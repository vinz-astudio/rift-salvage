  // ---- Pure AR Camera & Mathematical Explore ----
  // Retain a healthy stream across app switches. A backgrounded player may keep its
  // dimensions even after playback freezes, so verify frame progress before showing it.
  let camPending = false, camEpoch = 0, opening = null, suspended = false;
  const cameraWanted = () => mainMode === 'ar' && !radarOn() && !!state.cruiseActive && !document.hidden && !suspended && !activeMerchant && !openWindow && !$('accountModal').classList.contains('open');
  const usableStream = stream => stream?.getVideoTracks().some(t => t.readyState === 'live');
  let cameraFrame=0;
  function presentCamera(video,token) {
    const surface=$('cameraSurface');
    const ctx=surface.getContext('2d',{alpha:false});
    if(!ctx) return; // Native video remains available if canvas is unavailable.
    let last=-Infinity;
    function draw(now) {
      if(token!==camEpoch || !camActive) return;
      cameraFrame=requestAnimationFrame(draw);
      if(now-last<30 || video.readyState<2) return;
      const ratio=Math.min(window.devicePixelRatio||1,1.5);   // a camera picture gains nothing visible above 1.5x, and each frame is drawn
      const w=Math.round(surface.clientWidth*ratio), h=Math.round(surface.clientHeight*ratio);
      const vw=video.videoWidth, vh=video.videoHeight;
      if(!w||!h||!vw||!vh)return;
      if(surface.width!==w)surface.width=w;
      if(surface.height!==h)surface.height=h;
      // Draw the decoded pixels independently of the native video layer's size after resume.
      // On a turned phone the picture already follows the screen, so it is turned back against the page.
      const dw=turn?h:w, dh=turn?w:h, scale=Math.max(dw/vw,dh/vh);
      const sw=Math.min(vw,dw/scale), sh=Math.min(vh,dh/scale);
      try {
        if(turn){ ctx.setTransform(1,0,0,1,w/2,h/2); ctx.rotate(turn*Math.PI/180); }
        ctx.drawImage(video,(vw-sw)/2,(vh-sh)/2,sw,sh,turn?-dw/2:0,turn?-dh/2:0,dw,dh);
        if(turn)ctx.setTransform(1,0,0,1,0,0);
        surface.classList.add('ready');
        last=now;
      } catch {
        surface.classList.remove('ready');
      }
    }
    draw(performance.now());
  }
  function releaseStream() {
    cancelAnimationFrame(cameraFrame);
    cameraFrame=0;
    $('cameraSurface').classList.remove('ready');
    const stream = camStream;
    camStream = null;
    $('camVideo').srcObject = null;
    stream?.getTracks().forEach(t => { t.enabled=false; t.stop(); });
  }
  function stopCamera() {
    camEpoch++;
    camPending = camActive = false;
    preview = null;
    const v = $('camVideo');
    v.classList.remove('active');
    if (!camStream) return;
    v.pause();
    releaseStream();
  }

  function settledPicture(v, track, token) {
    return new Promise(resolve => {
      const from = performance.now(), initial = v.currentTime;
      let size = '', since = from, frames = 0, callback;
      function frame() {
        if (++frames < 2) callback = v.requestVideoFrameCallback(frame);
      }
      callback = v.requestVideoFrameCallback?.(frame);
      function finish(ok) {
        if (callback != null) v.cancelVideoFrameCallback?.(callback);
        resolve(ok);
      }
      (function look() {
        if (token !== camEpoch || !cameraWanted() || track.readyState === 'ended') return finish(false);
        const now = performance.now(), next = v.videoWidth + 'x' + v.videoHeight;
        if (next !== size) { size = next; since = now; }
        const fresh = v.requestVideoFrameCallback ? frames >= 2 : v.currentTime > initial;
        if (fresh && !track.muted && v.readyState >= 2 && v.videoWidth && v.videoHeight && now - since >= 200) return finish(true);
        if (now - from >= 1800) return finish(false);
        setTimeout(look, 40);
      })();
    });
  }

  async function startCamera() {
    if (!cameraWanted() || camActive || camPending) return;
    const v = $('camVideo'), retry = show => { $('btnRetryCam').style.display = show ? 'inline-flex' : 'none'; $('btnRetryCam').classList.toggle('hidden', !show); };
    if (!navigator.mediaDevices?.getUserMedia) return retry(true);
    const token = ++camEpoch;
    camPending = true;
    retry(false);
    try {
      for (;;) {
        const reused = usableStream(camStream);
        if (!reused) {
          if (camStream) releaseStream();
          // Share a permission request even if the page was suspended while it was open.
          opening ||= navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false
          }).then(stream => {
            camStream = stream;
            if (!cameraWanted()) releaseStream();
          }).finally(() => { opening = null; });
          await opening;
        }
        if (token !== camEpoch || !cameraWanted()) return;
        const track = camStream.getVideoTracks()[0];
        track.enabled = true;
        v.srcObject = null;
        v.srcObject = camStream;
        // A suspended play() can stay pending. Frame verification owns the timeout.
        v.play().catch(() => {});
        const ready = await settledPicture(v, track, token);
        if (token !== camEpoch || !cameraWanted()) return;
        if (ready) {
          camActive = true;
          presentCamera(v,token);
          v.classList.add('active');
          refreshPreview();
          return;
        }
        releaseStream();
        if (!reused) { retry(true); return; }
      }
    } catch {
      if (token === camEpoch) { releaseStream(); retry(true); }
    } finally {
      if (token === camEpoch) camPending = false;
    }
  }
  function suspendCamera() {
    if (suspended) return;
    suspended = true;
    if (mainMode === 'ar') stopCamera();
  }
  function resumeCamera() {
    if (document.hidden) return;
    suspended = false;
    if (cameraWanted()) startCamera();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? suspendCamera() : resumeCamera());
  window.addEventListener('pagehide', suspendCamera);
  window.addEventListener('pageshow', resumeCamera);
  function grabSampleRgba() {
    if (camActive) {
      const c = $('sampleCanvas'), ctx = c.getContext('2d', { willReadFrequently: true });
      const v = $('camVideo');
      if (v && v.readyState >= 2) {
        const s = Math.min(v.videoWidth, v.videoHeight) * 0.55;
        ctx.drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, 32, 32);
        return ctx.getImageData(0, 0, 32, 32).data;
      }
    }
    // High-entropy fallback when camera permission is unavailable/headless
    const out = new Uint8ClampedArray(32 * 32 * 4);
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e6)) >>> 0;
    for (let i = 0; i < 32 * 32; i++) {
      const x = (seed + i * 73) & 255;
      out[i * 4] = x;
      out[i * 4 + 1] = (x * 3 + 47) & 255;
      out[i * 4 + 2] = (x * 7 + 91) & 255;
      out[i * 4 + 3] = 255;
    }
    return out;
  }

