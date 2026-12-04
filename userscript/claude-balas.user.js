// ==UserScript==
// @name         Claude: Balas pesan (ala WhatsApp)
// @namespace    claude-balas-pesan
// @version      0.1.0
// @description  Tombol "Balas" di setiap bubble Claude di claude.ai. Kartu "Membalas Claude" muncul di atas kotak input; saat dikirim, kutipan pesan otomatis ditaruh di awal pesan Anda.
// @match        https://claude.ai/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // Struktur halaman claude.ai bisa berubah sewaktu-waktu; selektor dikumpulkan di sini
  // supaya mudah diperbaiki.
  const SEL = {
    assistant: '.font-claude-response, .font-claude-message',
    editor: 'div.ProseMirror[contenteditable="true"]',
    sendButton: 'button[aria-label*="Send" i], button[aria-label*="Kirim" i]',
  };
  const MAX_QUOTE = 800;
  const SNIPPET = 140;
  const ACCENT = '#25a3d9';

  let target = null; // teks pesan Claude yang sedang dibalas

  // ---------- gaya ----------
  const style = document.createElement('style');
  style.textContent = `
    .cbp-host { position: relative; }
    .cbp-btn {
      position: absolute; top: -6px; right: -6px; z-index: 20;
      display: none; align-items: center; gap: 4px;
      padding: 3px 10px; border-radius: 999px; cursor: pointer;
      font: 500 12px/1.4 system-ui, sans-serif;
      background: var(--cbp-bg, #fff); color: #333;
      border: 1px solid rgba(0,0,0,.15); box-shadow: 0 2px 6px rgba(0,0,0,.12);
    }
    .cbp-host:hover > .cbp-btn, .cbp-btn:focus-visible { display: inline-flex; }
    @media (hover: none) { .cbp-btn { display: inline-flex; opacity: .75; } }
    .cbp-card {
      position: fixed; z-index: 50; display: none;
      box-sizing: border-box; padding: 8px 36px 8px 12px; border-radius: 10px;
      border-left: 4px solid ${ACCENT};
      background: #f3f4f6; color: #333; box-shadow: 0 2px 10px rgba(0,0,0,.12);
      font: 13px/1.4 system-ui, sans-serif;
    }
    .cbp-card b { display: block; color: ${ACCENT}; font-weight: 600; }
    .cbp-card span { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; opacity: .8; }
    .cbp-close {
      position: absolute; top: 6px; right: 8px; border: 0; background: none;
      font-size: 16px; line-height: 1; cursor: pointer; color: #666;
    }
    @media (prefers-color-scheme: dark) {
      .cbp-btn { --cbp-bg: #2b2b2b; color: #eee; border-color: rgba(255,255,255,.2); }
      .cbp-card { background: #2a2f35; color: #ddd; }
      .cbp-close { color: #aaa; }
    }
  `;
  document.head.appendChild(style);

  // ---------- kartu "Membalas Claude" ----------
  const card = document.createElement('div');
  card.className = 'cbp-card';
  card.innerHTML = '<b>Membalas Claude</b><span></span><button class="cbp-close" title="Batal">✕</button>';
  card.querySelector('.cbp-close').addEventListener('click', () => setTarget(null));
  document.body.appendChild(card);

  function snippetOf(text) {
    const flat = text.replace(/\s+/g, ' ').trim();
    return flat.length > SNIPPET ? flat.slice(0, SNIPPET).trimEnd() + '…' : flat;
  }

  function quoteOf(text) {
    let body = text.trim();
    if (body.length > MAX_QUOTE) body = body.slice(0, MAX_QUOTE).trimEnd() + ' …';
    return body.split('\n').map(l => (l.trim() === '' ? '>' : '> ' + l)).join('\n');
  }

  function editor() {
    return document.querySelector(SEL.editor);
  }

  function placeCard() {
    const ed = editor();
    if (!target || !ed) { card.style.display = 'none'; return; }
    // Kotak input: naik ke pembungkus terdekat yang lebih lebar dari editornya.
    let box = ed;
    for (let i = 0; i < 6 && box.parentElement; i++) {
      box = box.parentElement;
      if (getComputedStyle(box).borderRadius !== '0px') break;
    }
    const r = box.getBoundingClientRect();
    card.style.display = 'block';
    card.style.left = r.left + 'px';
    card.style.width = r.width + 'px';
    card.style.top = (r.top - card.offsetHeight - 6) + 'px';
  }

  function setTarget(text) {
    target = text;
    card.querySelector('span').textContent = text ? snippetOf(text) : '';
    placeCard();
    if (text) editor()?.focus();
  }

  window.addEventListener('resize', placeCard);
  window.addEventListener('scroll', placeCard, true);
  setInterval(placeCard, 500);

  // ---------- tombol "Balas" di setiap bubble Claude ----------
  function decorate() {
    document.querySelectorAll(SEL.assistant).forEach(el => {
      if (el.dataset.cbp) return;
      el.dataset.cbp = '1';
      el.classList.add('cbp-host');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cbp-btn';
      btn.textContent = '↩ Balas';
      btn.addEventListener('click', ev => {
        ev.preventDefault();
        ev.stopPropagation();
        const text = el.innerText.replace(/↩ Balas\s*$/, '').trim();
        setTarget(text);
      });
      el.appendChild(btn);
    });
  }
  new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true });
  decorate();

  // ---------- saat mengirim: taruh kutipan di awal pesan ----------
  // Editor (ProseMirror) membaca posisi kursor baru sedikit terlambat, jadi pengiriman
  // ditahan sebentar: kursor ke awal, kutipan ditempel, lalu pengiriman diulang.
  const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));
  let resending = false;

  async function insertQuote() {
    const ed = editor();
    if (!target || !ed) return;
    const text = quoteOf(target) + '\n\n';
    setTarget(null);
    if (!ed.contains(document.activeElement)) {
      ed.focus();
      await tick(300); // editor mengabaikan perubahan kursor sesaat setelah difokuskan
    }
    const sel = window.getSelection();
    const range = document.createRange();
    range.setStart(ed.firstChild || ed, 0);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
    await tick();
    const data = new DataTransfer();
    data.setData('text/plain', text);
    const notHandled = ed.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
    );
    if (notHandled) document.execCommand('insertText', false, text);
    await tick();
  }

  document.addEventListener('keydown', ev => {
    if (resending || ev.key !== 'Enter' || ev.shiftKey || ev.isComposing || !target) return;
    if (!ev.target.closest || !ev.target.closest(SEL.editor)) return;
    if (!editor()?.innerText.trim()) return; // pesan kosong: biarkan
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const ed = editor();
    insertQuote().then(() => {
      resending = true;
      ed.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true,
      }));
      resending = false;
    });
  }, true);

  document.addEventListener('click', ev => {
    if (resending || !target) return;
    const btn = ev.target.closest && ev.target.closest(SEL.sendButton);
    if (!btn) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    insertQuote().then(() => {
      resending = true;
      btn.click();
      resending = false;
    });
  }, true);

  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && target) setTarget(null);
  });
})();
