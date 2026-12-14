document.getElementById('healthBtn').addEventListener('click', async () => {
  const resultEl = document.getElementById('result');
  try {
    const response = await fetch('/api/health');
    const data = await response.json();
    resultEl.textContent = JSON.stringify(data, null, 2);
  } catch (err) {
    resultEl.textContent = 'Server is not reachable';
  }
});
