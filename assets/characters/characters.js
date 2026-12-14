(() => {
  'use strict';
  const roles = [
    { id: 'frog', zh: '麻薯青蛙', en: 'Mochi Frog', thumb: 'assets/characters/frog-thumb.webp' },
    { id: 'helmet', zh: '机甲蓝兽', en: 'Armored Buddy', thumb: 'assets/characters/helmet/front.webp' },
    { id: 'bee', zh: '耳机蜜蜂猫', en: 'Headset Bee Cat', thumb: 'assets/characters/bee/front.webp' },
    { id: 'orange', zh: '橘子团子', en: 'Orange Buddy', thumb: 'assets/characters/orange/front.webp' }
  ];
  const originalIds = ['sp-back', 'sp-turn-1', 'sp-turn-2', 'sp-turn-3', 'sp-side', 'sp-turn-5', 'sp-turn-6', 'sp-turn-7', 'sp-front-base'];
  const cache = new Map();
  const storageKey = 'mochitree_character_v1';
  let active = roles[0];
  let pending = 0;
  let status = 'idle';
  const root = document.createElement('aside');
  root.id = 'characterPicker';
  root.innerHTML = `<button type="button" class="character-toggle" id="characterToggle" aria-expanded="false" aria-controls="characterPanel">
      <img src="${active.thumb}" alt="" width="36" height="38"><span class="character-toggle-copy"><small></small><strong></strong></span><i class="character-chevron" aria-hidden="true"></i>
    </button><section id="characterPanel" class="character-panel" aria-labelledby="characterPanelTitle" hidden>
      <h2 id="characterPanelTitle"></h2><p class="character-panel-intro"></p>
      <div class="character-grid" role="radiogroup">${roles.map(role => `<button type="button" class="character-option" role="radio" data-character="${role.id}" aria-checked="${role.id === active.id}" tabindex="${role.id === active.id ? 0 : -1}"><img src="${role.thumb}" alt="" width="68" height="76" loading="lazy"><span></span></button>`).join('')}</div>
      <p class="character-status" role="status" aria-live="polite"></p>
    </section>`;
  document.body.append(root);
  const toggle = root.querySelector('.character-toggle');
  const panel = root.querySelector('.character-panel');
  const options = Array.from(root.querySelectorAll('.character-option'));
  const live = root.querySelector('.character-status');
  const english = () => document.documentElement.lang === 'en';
  const name = role => english() ? role.en : role.zh;
  function render() {
    toggle.setAttribute('aria-label', english() ? 'Choose character' : '选择角色');
    toggle.querySelector('small').textContent = english() ? 'CHARACTER' : '切换角色';
    toggle.querySelector('strong').textContent = name(active);
    toggle.querySelector('img').src = active.thumb;
    root.querySelector('h2').textContent = english() ? 'Your tree companions' : '选择你的树上伙伴';
    root.querySelector('.character-panel-intro').textContent = english() ? 'Switch the whole tree. Squeeze, drag and play.' : '整棵树一起换装，继续捏捏、拖拽和玩耍。';
    root.querySelector('[role="radiogroup"]').setAttribute('aria-label', english() ? 'Characters' : '角色');
    options.forEach((button, index) => {
      button.querySelector('span').textContent = name(roles[index]);
      button.setAttribute('aria-label', name(roles[index]));
      button.setAttribute('aria-checked', String(roles[index].id === active.id));
      button.tabIndex = roles[index].id === active.id ? 0 : -1;
    });
    document.querySelectorAll('.mood-btn').forEach(button => {
      button.disabled = active.id !== 'frog';
      button.title = active.id === 'frog' ? '' : (english() ? 'This companion keeps its original expression.' : '这个伙伴保留图片中的原有表情。');
    });
    live.dataset.error = String(status === 'error');
    live.textContent = status === 'loading' ? (english() ? 'Getting your companion ready…' : '正在准备新伙伴…')
      : status === 'error' ? (english() ? 'Could not load. Please try again.' : '加载失败，请再点一次重试。')
      : status === 'ready' ? (english() ? `Now playing with ${name(active)}.` : `已换成${name(active)}，去捏一下吧。`)
      : (english() ? 'Your choice is remembered on this device.' : '会记住你在这台设备上选择的角色。');
  }
  function open(value, focus = false) {
    panel.hidden = !value;
    toggle.setAttribute('aria-expanded', String(value));
    if (value && focus) options.find(option => option.getAttribute('aria-checked') === 'true').focus();
  }
  async function decoded(image) {
    if (image.decode) await image.decode();
    else if (!image.complete) await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
    if (!image.naturalWidth) throw new Error('Character image unavailable');
    return image;
  }
  function load(role) {
    if (!cache.has(role.id)) {
      const work = role.id === 'frog'
        ? Promise.all(originalIds.map(id => decoded(document.getElementById(id)))).then(images => ({ images }))
        : Promise.all(['back', 'side', 'front', 'top', ...(role.id === 'orange' ? [] : ['bottom'])].map(async view => {
            const image = new Image();
            image.src = new URL(`assets/characters/${role.id}/${view}.webp`, document.baseURI).href;
            return decoded(image);
          })).then(([back, side, front, top, bottom]) => ({
            images: [back, back, side, side, side, side, front, front, front], top, bottom
          }));
      cache.set(role.id, work.catch(error => { cache.delete(role.id); throw error; }));
    }
    return cache.get(role.id);
  }
  async function select(role) {
    const ticket = ++pending;
    status = 'loading';
    options.forEach(button => button.classList.toggle('is-loading', button.dataset.character === role.id));
    root.setAttribute('aria-busy', 'true');
    render();
    try {
      const views = await load(role);
      if (ticket !== pending) return;
      const change = { id: role.id, ...views, applied: false };
      window.dispatchEvent(new CustomEvent('mochi:character-change', { detail: change }));
      if (!change.applied) throw new Error('Stage has not accepted the character');
      active = role;
      root.dataset.activeCharacter = role.id;
      status = 'ready';
      try { localStorage.setItem(storageKey, role.id); } catch (_) {}
    } catch (_) {
      if (ticket === pending) status = 'error';
    } finally {
      if (ticket === pending) {
        options.forEach(button => button.classList.remove('is-loading'));
        root.removeAttribute('aria-busy');
        render();
      }
    }
  }
  toggle.addEventListener('click', event => { event.stopPropagation(); open(panel.hidden); });
  root.addEventListener('pointerdown', event => event.stopPropagation());
  options.forEach((button, index) => {
    button.addEventListener('click', event => { event.stopPropagation(); select(roles[index]); });
    button.addEventListener('keydown', event => {
      const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0;
      if (step) {
        event.preventDefault();
        const next = (index + step + roles.length) % roles.length;
        options[next].focus();
        select(roles[next]);
      }
    });
  });
  document.addEventListener('pointerdown', event => { if (!root.contains(event.target)) open(false); });
  root.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Escape') { event.preventDefault(); open(false); toggle.focus(); } });
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  root.dataset.activeCharacter = active.id;
  render();
  try {
    const saved = roles.find(role => role.id === localStorage.getItem(storageKey));
    if (saved && saved.id !== active.id) select(saved);
  } catch (_) {}
})();
