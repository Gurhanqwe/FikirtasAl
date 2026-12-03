import './App.css';
import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);
export default function App() {
  const [fikir, setFikir] = useState('');
  const [gecmis, setGecmis] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');
const [session, setSession] = useState(null);
const [email, setEmail] = useState('');
const [password, setPassword] = useState('');useEffect(() => {
  supabase.auth.getSession().then(({ data }) => {
    setSession(data.session);
  });

  const { data: { subscription } } =
    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

  return () => subscription.unsubscribe();
}, []);
  async function kayitOl() {
  setHata('');
  const { error } = await supabase.auth.signUp({
    email,
    password
  });
  setHata(error ? error.message : 'E-postanızı kontrol edin.');
}

async function girisYap() {
  setHata('');
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });
  if (error) setHata(error.message);
}

async function cikisYap() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    setHata(error.message);
    return;
  }
  setGecmis([]);
  setProjectId(null);
  setFikir('');
  setPassword('');
  setHata('');
}
  async function fikirUret() {
    if (!fikir.trim() || yukleniyor) return;

    const mesaj = fikir.trim();
    setYukleniyor(true);
    setHata('');

    try {
      const response = await fetch('/api/fikir', {
        method: 'POST',
        headers: {
'Content-Type': 'application/json',
'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
  fikir: mesaj,
  gecmis,
  project_id: projectId
})
      });

      const data = await response.json();
      const cevap = data.sonuc || data.cevap || data.result;
if (data.premium_required === true) {
  setHata('Devam etmek için Premium üyelik gerekiyor.');
  return;
}
      if (!response.ok || !cevap) {
        setHata(data.hata || data.error || 'Yanıt alınamadı.');
        return;
      }
setProjectId(data.project_id);
      setGecmis(eski => [
        ...eski,
        { role: 'user', text: mesaj },
        { role: 'model', text: cevap }
      ]);

      setFikir('');

    } catch {
      setHata('Sunucu bağlantısı kurulamadı.');
    } finally {
      setYukleniyor(false);
    }
  }
  if (!session) {
    return (
      <main style={{ padding: 30, textAlign: 'center' }}>
        <img src="/logo.png" width="250" alt="FİKİRTAŞ AI" />
        <h2>FİKİRTAŞ AI Üyelik</h2>
        <input
          type="email"
          placeholder="E-posta adresiniz"
          value={email}
          onChange={e => setEmail(e.target.value)}
        />
        <br /><br />
        <input
          type="password"
          placeholder="Şifreniz"
          value={password}
          onChange={e => setPassword(e.target.value)}
        />
        <br /><br />
        <button onClick={girisYap}>Giriş Yap</button>
        <button onClick={kayitOl}>Kayıt Ol</button>
        {hata && <p>{hata}</p>}
      </main>
    );
  }
  return (
    <main style={{ padding: 30, textAlign: 'center' }}>

      <img
        src="/logo.png"
        alt="FİKİRTAŞ AI"
        style={{ width: 250, maxWidth: '100%' }}
      />

      <p>Fikirden Değere</p>
<button onClick={cikisYap} disabled={yukleniyor}>Çıkış Yap</button>
      <button
        disabled={yukleniyor}
        onClick={() => {
          setGecmis([]);
          setProjectId(null);
          setFikir('');
          setHata('');
        }}
      >
        + Yeni Sohbet
      </button>

      <div style={{
        maxWidth: 800,
        margin: '20px auto',
        textAlign: 'left'
      }}>
        {gecmis.map((mesaj, i) => (
          <div key={i} style={{
            padding: 16,
            marginBottom: 12,
            borderRadius: 12,
            background: mesaj.role === 'user'
              ? '#4338ca'
              : '#1e293b',
            color: 'white',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere'
          }}>
            <strong>
              {mesaj.role === 'user'
                ? 'Siz'
                : 'FİKİRTAŞ AI'}
            </strong>
            <p>{mesaj.text}</p>
          </div>
        ))}
      </div>

      <textarea
        value={fikir}
        disabled={yukleniyor}
        onChange={e => setFikir(e.target.value)}
        placeholder="Mesajınızı yazın..."
        rows={4}
        style={{ width: '90%', maxWidth: 600 }}
      />

      <div>
        <button
          onClick={fikirUret}
          disabled={yukleniyor || !fikir.trim()}
        >
          {yukleniyor ? 'Düşünüyor...' : 'Gönder'}
        </button>
      </div>

      {hata && <p role="alert">{hata}</p>}
      {hata === 'Devam etmek için Premium üyelik gerekiyor.' && (
 <details style={{
  background: '#102542',
  color: 'white',
  padding: 20,
  borderRadius: 16,
  margin: '20px auto',
  maxWidth: 400,
  border: '1px solid #00bfff'
}}>
  <summary style={{ cursor: 'pointer' }}>
    💎 Premium'a Geç
  </summary>
  <h2 style={{ color: '#00d4ff' }}>
    FİKİRTAŞ AI Premium
  </h2>
  <p>Fikirlerini kazanca dönüştür!</p>
  <p>Premium ile hedeflenen özellikler:</p>
  <p>✓ Yeni iş fikirleri</p>
  <p>✓ Detaylı pazar ve rakip analizi</p>
  <p>✓ Maliyet ve kazanç hesaplama</p>
  <p>✓ Adım adım iş geliştirme</p>
  <p>✓ PDF iş planı</p>
  <button disabled>
    Abonelik yakında
  </button>
</details>
)}
    </main>
  );
}
