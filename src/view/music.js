// 선택한 음악은 개인 브라우저에서만 사용한다. 경기 명령이나 저장 데이터에 파일을 넣지 않는다.
const DEFAULT_THEME = new URL('./first-banner.mp3', import.meta.url).href;

function musicLibrary() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('defense-music', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('tracks');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function musicTrack(library, file) {
  const db = await library;
  return new Promise((resolve, reject) => {
    const tx = db.transaction('tracks', file === undefined ? 'readonly' : 'readwrite');
    const store = tx.objectStore('tracks');
    const task = file === undefined ? store.get('bgm') : file ? store.put(file, 'bgm') : store.delete('bgm');
    tx.oncomplete = () => resolve(task.result);
    tx.onabort = () => reject(tx.error);
  });
}

export class BackgroundMusic {
  constructor(muted) {
    const get = id => document.getElementById(id);
    const element = this.player = new Audio();
    element.preload = 'none';
    element.loop = true;
    element.src = DEFAULT_THEME;
    element.muted = muted;
    this.dialog = get('musicDialog');
    this.name = get('musicName');
    this.themeName = this.name.textContent;
    this.toggle = get('musicToggle');
    this.remove = get('musicRemove');
    this.keep = get('musicKeep');
    this.quick = get('quickMusic');
    this.volume = get('musicVolume');
    this.status = get('musicStatus');
    this.wanted = true;
    this.unlocked = false;
    this.revision = 0;
    const picker = get('musicFile');
    for (const button of document.querySelectorAll('[data-music]')) {
      button.addEventListener('click', () => {
        button.blur();
        this.dialog.showModal();
      });
    }
    get('musicClose').onclick = () => this.dialog.close();
    get('musicPick').onclick = () => picker.click();
    picker.onchange = () => {
      const file = picker.files[0];
      if (!file) return;
      picker.value = '';
      this.select(file);
    };
    this.remove.onclick = () => this.select(null);
    this.toggle.onclick = () => {
      this.unlocked = true;
      this.setWanted(element.paused);
      this.sync();
    };
    this.keep.onchange = () => this.save();
    try {
      this.wanted = localStorage.getItem('defense-music-paused') !== '1';
      const level = Number(localStorage.getItem('defense-music-volume') ?? this.volume.value);
      if (level >= 0 && level <= 100) this.volume.value = level;
    } catch { /* 저장소를 막은 창에서도 현재 파일은 재생할 수 있다. */ }
    const setVolume = () => {
      element.volume = Number(this.volume.value) / 100;
      get('musicLevel').textContent = this.volume.value + '%';
      this.render();
    };
    this.volume.oninput = setVolume;
    this.volume.onchange = () => {
      try { localStorage.setItem('defense-music-volume', this.volume.value); } catch {}
    };
    setVolume();
    element.onplay = element.onpause = () => this.render();
    element.onerror = () => {
      if (!element.error) return;
      this.wanted = false;
      this.message = this.file ? '이 파일을 재생할 수 없습니다. 다른 곡을 고르거나 기본곡을 복원하세요.' : '기본곡을 불러오지 못했습니다. 새로고침해 주세요.';
      this.render();
    };
    document.addEventListener('visibilitychange', () => this.sync());
    // 저장한 곡의 자동 재생이 막히면 첫 조작에서 이어 간다.
    const unlock = event => {
      if (event.target === this.toggle) return;
      this.unlocked = true;
      if (this.wanted && element.paused && !this.pending) this.sync();
    };
    for (const type of ['pointerup', 'keydown']) addEventListener(type, unlock, true);
    this.library = musicLibrary();
    musicTrack(this.library).then(file => {
      if (file && !this.revision) {
        this.keep.checked = true;
        this.select(file, true);
      }
    }).catch(() => { this.noLibrary = true; this.render(); });
  }

  render() {
    const playing = !this.player.paused;
    this.remove.disabled = !this.file;
    this.keep.disabled = !this.file || !!this.noLibrary;
    this.toggle.textContent = playing ? '일시정지' : '재생';
    this.quick.classList.toggle('playing', playing && !this.player.muted && this.player.volume > 0);
    this.status.textContent = this.message || (this.player.muted ? '전체 음소거 중입니다. 스피커 버튼으로 켤 수 있습니다.' : '');
  }

  setWanted(wanted) {
    this.wanted = wanted;
    try { localStorage.setItem('defense-music-paused', wanted ? '0' : '1'); } catch {}
  }

  setMuted(muted) {
    this.player.muted = muted;
    this.render();
  }

  select(file, restored = false) {
    this.revision++;
    this.player.pause();
    if (this.url) URL.revokeObjectURL(this.url);
    this.file = file;
    this.message = '';
    this.name.textContent = file?.name ?? this.themeName;
    this.url = file ? URL.createObjectURL(file) : null;
    this.pending = false;
    this.player.src = this.url ?? DEFAULT_THEME;
    if (!file) this.keep.checked = false;
    if (!restored) {
      this.unlocked = true;
      this.setWanted(true);
    }
    this.sync();
    if (!restored) this.save();
  }

  async save() {
    if (this.noLibrary) return;
    const revision = this.revision;
    try {
      await musicTrack(this.library, this.keep.checked ? this.file : null);
    } catch {
      if (revision !== this.revision) return;
      this.keep.checked = false;
      this.message = '브라우저의 음악 저장소를 변경하지 못했습니다. 저장 공간과 설정을 확인해 주세요.';
      this.render();
    }
  }

  async sync() {
    const revision = this.revision;
    if (!this.wanted || !this.unlocked || document.hidden) {
      this.player.pause();
      this.render();
      return;
    }
    this.message = '';
    this.pending = true;
    try {
      await this.player.play();
    } catch (error) {
      if (revision !== this.revision || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') this.message = '재생 버튼을 눌러 음악을 시작하세요.';
      else {
        this.message = '재생할 수 없는 파일입니다. 다른 곡을 선택해 주세요.';
        this.wanted = false;
      }
    } finally {
      if (revision === this.revision) {
        this.pending = false;
        this.render();
      }
    }
  }
}
