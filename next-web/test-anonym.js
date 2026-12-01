const testAnonym = async () => {
  const res = await fetch('https://anonymsms.com/', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
  const text = await res.text();
  const msgRes = await fetch('https://anonymsms.com/number/46726415910/', { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } });
  const msgText = await msgRes.text();
  console.log('Length:', msgText.length);
  const idx = msgText.indexOf('ago');
  if (idx !== -1) {
    console.log('HTML near messages:', msgText.substring(Math.max(0, idx - 500), idx + 500));
  } else {
    console.log('Could not find "ago"');
  }
};
testAnonym();
