import { createClient } from '@supabase/supabase-js';
import express from 'express';
import { loadEnvFile } from 'node:process';

try {
  loadEnvFile();
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY
);
const app = express();
app.use(express.json());

app.post('/api/fikir', async (req, res) => {
  let hakIadeEt = async () => {};
  try {
   const token = req.headers.authorization?.split(' ')[1];

if (!token) {
  return res.status(401).json({ hata: 'Lütfen giriş yapın.' });
}

const { data: { user }, error: authError } =
  await supabase.auth.getUser(token);

if (authError || !user) {
  return res.status(401).json({ hata: 'Oturum geçersiz.' });
}
    const { fikir, gecmis = [] } = req.body;

    if (typeof fikir !== 'string' || !fikir.trim()) {
      return res.status(400).json({
        hata: 'Önce bir mesaj yaz.'
      });
    }

    const sohbet = Array.isArray(gecmis)
      ? gecmis.slice(-20).filter(m =>
          m &&
          ['user', 'model'].includes(m.role) &&
          typeof m.text === 'string'
        ).map(m => ({
          role: m.role,
          parts: [{ text: m.text.slice(0, 12000) }]
        }))
      : [];
const projectId = req.body.project_id || null;

const params = {
  p_user_id: user.id,
  p_project_id: projectId,
  p_title: fikir.trim().slice(0, 100)
};

let {
  data: reservedProjectId,
  error: limitError
} = await supabaseAdmin.rpc(
  'reserve_premium_question', params
);

let isPremium = !limitError;

if (limitError?.message?.includes('PREMIUM_REQUIRED')) {
  const result = await supabaseAdmin.rpc(
    'reserve_free_question', params
  );

  reservedProjectId = result.data;
  limitError = result.error;
  isPremium = false;
}

if (limitError) {
  console.error('Supabase limit hatasi:', limitError);

  if (limitError.message.includes('PREMIUM_REQUIRED')) {
    return res.status(403).json({
      hata: 'Ücretsiz kullanım hakkınız doldu.',
      premium_required: true
    });
  }

  return res.status(400).json({
    hata: 'Proje veya kullanım hakkı kontrol edilemedi.'
  });
}

hakIadeEt = async () => {
  if (isPremium) return;

  const { error } = await supabaseAdmin.rpc(
    'refund_free_question',
    {
      p_user_id: user.id,
      p_project_id: reservedProjectId,
      p_new_project: !projectId
    }
  );

  if (error) {
    console.error('Hak iade hatasi:', error);
  }
};
    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': process.env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: 'Sen FİKİRTAŞ AI adlı Türkçe yapay zekâ asistanısın. Önceki konuşmaları dikkate al. Kullanıcının sorularını bağlama uygun cevapla. Fikirlerini analiz et ve geliştir. Gerektiğinde iş planı, maliyet ve gelir tahminleri sun. Kesin olmayan bilgileri tahmin olarak belirt.'
            }]
          },
          contents: [
            ...sohbet,
            {
              role: 'user',
              parts: [{ text: fikir }]
            }
          ]
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      await hakIadeEt();
      console.error('Gemini hatası:', response.status);

      return res.status(response.status).json({
        hata: response.status === 429
          ? 'Kullanım limitine ulaşıldı. Lütfen daha sonra tekrar deneyin.'
          : 'Bir hata oluştu. Lütfen tekrar deneyin.'
      });
    }
const cevap = data.candidates?.[0]?.content?.parts
  ?.map(p => p.text || '').join('').trim();

if (!cevap) {
  await hakIadeEt();
  return res.status(502).json({
    hata: 'Yanıt alınamadı. Lütfen tekrar deneyin.'
  });
}
   const { error: messageError } = await supabaseAdmin
  .from('messages')
  .insert([
    {
      project_id: reservedProjectId,
      role: 'user',
      content: fikir
    },
    {
      project_id: reservedProjectId,
      role: 'assistant',
      content: cevap
    }
  ]);

if (messageError) {
  console.error('Mesaj kayıt hatası:', messageError);
}
    res.json({
  project_id: reservedProjectId,
  sonuc: cevap
});

  } catch (error) {
    await hakIadeEt();
    res.status(500).json({
      hata: 'Sunucu hatası.'
    });
  }
});

app.use(express.static('dist'));

app.listen(process.env.PORT || 3003, () => {
  console.log('FİKİRTAŞ AI sunucusu hazır!');
});
