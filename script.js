(() => {
  const STORAGE_KEY = 'profileSiteV1';
  const body = document.body;
  const root = document.documentElement;

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  // ---------- Estado ----------
  let state = { texts: {}, images: {}, settings: {} };

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved) state = { texts: {}, images: {}, settings: {}, ...saved };
    } catch (e) { /* ignora */ }
  }

  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e) {
        alert('Não foi possível salvar: as imagens podem estar grandes demais para o armazenamento do navegador. Use "Exportar" para guardar um backup.');
      }
    }, 250);
  }

  // ---------- Aplicar estado ----------
  function applyTexts() {
    $$('[data-key]').forEach(el => {
      const v = state.texts[el.dataset.key];
      if (v !== undefined) el.innerHTML = v;
    });
  }

  function setImage(key, dataUrl) {
    const el = $(`[data-img="${key}"]`);
    if (!el) return;
    if (dataUrl) {
      el.style.backgroundImage = `url("${dataUrl}")`;
      el.dataset.hasImg = '1';
    } else {
      el.style.backgroundImage = '';
      delete el.dataset.hasImg;
    }
  }
  function applyImages() {
    $$('[data-img]').forEach(el => setImage(el.dataset.img, state.images[el.dataset.img]));
  }

  const colorMain = $('#colorMain');
  const colorAccent = $('#colorAccent');
  const fontSelect = $('#fontSelect');

  function applySettings() {
    const s = state.settings;
    if (s.main) { root.style.setProperty('--main', s.main); colorMain.value = s.main; }
    if (s.accent) { root.style.setProperty('--accent', s.accent); colorAccent.value = s.accent; }
    if (s.font) { root.style.setProperty('--font', s.font); fontSelect.value = s.font; }
    if (s.editing === false) setEditing(false);
  }

  // ---------- Corações da barra ----------
  function fillHearts() {
    const el = $('.hearts');
    el.dataset.hearts = '♡ '.repeat(120);
  }

  // ---------- Edição de texto ----------
  $$('.editable').forEach(el => {
    el.addEventListener('input', () => {
      state.texts[el.dataset.key] = el.innerHTML;
      save();
    });

    // Campos de linha única: Enter não quebra linha
    if (el.classList.contains('single')) {
      el.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
      });
    }

    // Cola apenas texto puro
    el.addEventListener('paste', e => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData).getData('text/plain');
      document.execCommand('insertText', false, text);
    });
  });

  // Atalhos: Ctrl+B / Ctrl+I funcionam nativamente em contenteditable

  // ---------- Modo editar / visualizar ----------
  const btnToggle = $('#btnToggle');
  function setEditing(on) {
    body.classList.toggle('editing', on);
    $$('.editable').forEach(el => el.setAttribute('contenteditable', on ? 'true' : 'false'));
    btnToggle.textContent = on ? '👁 Visualizar' : '✏️ Editar';
    state.settings.editing = on;
    save();
  }
  btnToggle.addEventListener('click', () => setEditing(!body.classList.contains('editing')));

  // ---------- Upload de imagens ----------
  const imgFile = $('#imgFile');
  let targetKey = null;

  $$('[data-img]').forEach(el => {
    el.addEventListener('click', e => {
      if (!body.classList.contains('editing')) return;
      if (e.target.closest('[contenteditable="true"]')) return; // clique em legenda
      targetKey = el.dataset.img;
      imgFile.click();
    });
    el.addEventListener('dblclick', e => {
      if (!body.classList.contains('editing')) return;
      if (e.target.closest('[contenteditable="true"]')) return;
      if (state.images[el.dataset.img] && confirm('Remover esta imagem?')) {
        delete state.images[el.dataset.img];
        setImage(el.dataset.img, null);
        save();
      }
    });
  });

  function resizeImage(file, maxSize = 1400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.85));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  imgFile.addEventListener('change', async () => {
    const file = imgFile.files[0];
    imgFile.value = '';
    if (!file || !targetKey) return;
    const max = targetKey === 'avatar' ? 500 : 1400;
    try {
      const url = await resizeImage(file, max);
      state.images[targetKey] = url;
      setImage(targetKey, url);
      save();
    } catch (e) {
      alert('Não foi possível carregar essa imagem.');
    }
  });

  // ---------- Cores e fonte ----------
  colorMain.addEventListener('input', () => {
    root.style.setProperty('--main', colorMain.value);
    state.settings.main = colorMain.value; save();
  });
  colorAccent.addEventListener('input', () => {
    root.style.setProperty('--accent', colorAccent.value);
    state.settings.accent = colorAccent.value; save();
  });
  fontSelect.addEventListener('change', () => {
    root.style.setProperty('--font', fontSelect.value);
    state.settings.font = fontSelect.value; save();
  });

  // ---------- Exportar / Importar / Resetar ----------
  $('#btnExport').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'meu-perfil.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  const importFile = $('#importFile');
  $('#btnImport').addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', () => {
    const f = importFile.files[0];
    importFile.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        state = { texts: {}, images: {}, settings: {}, ...data };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        location.reload();
      } catch (e) { alert('Arquivo inválido.'); }
    };
    r.readAsText(f);
  });

  $('#btnReset').addEventListener('click', () => {
    if (confirm('Apagar todas as alterações e voltar ao modelo original?')) {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  });

  // ---------- Início ----------
  load();
  fillHearts();
  applyTexts();
  applyImages();
  applySettings();
  if (state.settings.editing === false) setEditing(false);
})();
