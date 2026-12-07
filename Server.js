import { createClient } from '@supabase/supabase-js';
import express from 'express';
import { loadEnvFile } from 'node:process';
import { createHmac, timingSafeEqual } from 'node:crypto';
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
      role: 'model',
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
app.use(express.urlencoded({ extended: false }));
app.post('/api/shopier/notification', async (req, res) => {
  return res.sendStatus(410);
  const payload = req.body?.res;
  const hash = req.body?.hash;
  const username = process.env.SHOPIER_OSB_USERNAME;
  const password = process.env.SHOPIER_OSB_PASSWORD;

  if (!username || !password) {
    return res.sendStatus(503);
  }

  if (
    typeof payload !== 'string' ||
    typeof hash !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(hash)
  ) {
    return res.sendStatus(400);
  }

  const expected = createHmac('sha256', password)
    .update(payload + username)
    .digest();

  if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) {
    return res.sendStatus(401);
  }

    let order;

  try {
    order = JSON.parse(
      Buffer.from(payload, 'base64').toString('utf8')
    );
  } catch {
    return res.sendStatus(400);
  }

  if (String(order?.istest) === '1') {
    return res.status(200).send('success');
  }

    if (
    String(order?.istest) !== '0' ||
    String(order.currency) !== '0' ||
    String(order.productid) !== '53865986' ||
    Number(order.price) !== 99 ||
    Number(order.productcount) !== 1
  ) {
    return res.sendStatus(400);
  }

  const email = String(order.customernote || '').trim();
  const orderId = String(order.orderid || '').trim();

  if (!email || !orderId) {
    return res.sendStatus(400);
  }

    if (process.env.SHOPIER_LIVE_ENABLED !== 'true') {
    return res.sendStatus(503);
  }

  const { data: userId, error: userError } =
    await supabaseAdmin.rpc('find_shopier_user', {
      p_email: email
    });

  if (userError || !userId) {
    return res.sendStatus(422);
  }

  const { error: paymentError } =
    await supabaseAdmin.rpc('activate_shopier_premium', {
      p_order_id: orderId,
      p_user_id: userId,
      p_product_id: '53865986',
      p_amount: 99
    });

  if (paymentError) {
    return res.sendStatus(500);
  }

  return res.status(200).send('success');
});
app.post('/api/shopier/webhook', async (req, res) => {
  try {
    const key = process.env.SHOPIER_WEBHOOK_TOKEN;
    const signature = req.headers['shopier-signature'];

    if (!key) return res.sendStatus(503);

    if (
      typeof signature !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(signature)
    ) {
      return res.sendStatus(401);
    }

    const expected = createHmac('sha256', key)
      .update(JSON.stringify(req.body))
      .digest();

    if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
      return res.sendStatus(401);
    }

    if (req.headers['shopier-event'] !== 'order.created') {
      return res.sendStatus(200);
    }

    const order = req.body;
    const items = order.lineItems;

    if (
      order.paymentStatus !== 'paid' ||
      order.currency !== 'TRY' ||
      Number(order.totals?.total) !== 99 ||
      !Array.isArray(items) ||
      items.length !== 1 ||
      String(items[0].productId) !== '53865986' ||
      Number(items[0].quantity) !== 1 ||
      Number(items[0].total) !== 99
    ) {
      return res.sendStatus(400);
    }

    const email = String(order.note || '').trim();
    const orderId = String(order.id || '').trim();

    if (!email || !orderId) {
      return res.sendStatus(400);
    }

    if (process.env.SHOPIER_WEBHOOK_LIVE !== 'true') {
      return res.sendStatus(503);
    }

    const { data: userId, error: userError } =
      await supabaseAdmin.rpc('find_shopier_user', {
        p_email: email
      });

    if (userError || !userId) {
      return res.sendStatus(422);
    }

    const { error: paymentError } =
      await supabaseAdmin.rpc('activate_shopier_premium', {
        p_order_id: orderId,
        p_user_id: userId,
        p_product_id: '53865986',
        p_amount: 99
      });

    if (paymentError) {
      return res.sendStatus(500);
    }

    return res.status(200).send('success');
  } catch {
    return res.sendStatus(500);
  }
});
app.listen(process.env.PORT || 3003, () => {
  console.log('FİKİRTAŞ AI sunucusu hazır!');
});
