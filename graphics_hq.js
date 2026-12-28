// MOTORE GRAFICO HQ: Bump/Roughness Maps 512px, Architettura Dettagliata & Anatomia Scolpita
window.HQGraphics = {
  initToneMapping(renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  },

  makeDetailedMaterial(type, customHex) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas'); b.width = 512; b.height = 512;
    const bctx = b.getContext('2d');

    if (type === 'legno' || type === 'legno_cuoio') {
      ctx.fillStyle = customHex || '#6b4226'; ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 64) {
        ctx.fillStyle = 'rgba(25,12,5,0.45)'; ctx.fillRect(0, y, 512, 4);
        bctx.fillStyle = '#202020'; bctx.fillRect(0, y, 512, 5);
        for (let i = 0; i < 40; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,220,180,0.06)' : 'rgba(20,10,0,0.12)';
          ctx.fillRect(0, y + Math.random() * 60, 512, 2);
        }
      }
    } else if (type === 'lamiera') {
      ctx.fillStyle = customHex || '#475569'; ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 32) {
        ctx.fillStyle = x % 64 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
        ctx.fillRect(x, 0, 16, 512);
        bctx.fillStyle = x % 64 === 0 ? '#d0d0d0' : '#303030';
        bctx.fillRect(x, 0, 16, 512);
      }
      // Rivetti metallici
      for (let y = 32; y < 512; y += 128) {
        for (let x = 24; x < 512; x += 64) {
          bctx.fillStyle = '#ffffff'; bctx.beginPath(); bctx.arc(x, y, 4, 0, Math.PI * 2); bctx.fill();
        }
      }
    } else if (type === 'marmo' || type === 'marmo_acciaio') {
      ctx.fillStyle = customHex || '#ebe5d8'; ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 35; i++) {
        ctx.strokeStyle = 'rgba(130,120,105,0.16)'; ctx.lineWidth = 1 + Math.random() * 3;
        ctx.beginPath(); ctx.moveTo(Math.random() * 512, 0);
        ctx.bezierCurveTo(Math.random() * 512, 170, Math.random() * 512, 340, Math.random() * 512, 512);
        ctx.stroke();
      }
      for (let y = 0; y < 512; y += 128) {
        bctx.fillStyle = '#404040'; bctx.fillRect(0, y, 512, 3);
      }
    } else if (type === 'ossidiana') {
      ctx.fillStyle = customHex || '#160e24'; ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#707070'; bctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = 'rgba(155,48,255,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(Math.random() * 512, Math.random() * 512);
        ctx.lineTo(Math.random() * 512, Math.random() * 512); ctx.stroke();
      }
    } else {
      ctx.fillStyle = customHex || '#c99e32'; ctx.fillRect(0, 0, 512, 512);
      bctx.fillStyle = '#808080'; bctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
        ctx.fillRect(0, y, 512, 2);
      }
    }

    const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const bumpMap = new THREE.CanvasTexture(b); bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({
      map, bumpMap, bumpScale: 0.08,
      roughness: type === 'legno' || type === 'legno_cuoio' ? 0.82 : type === 'marmo' ? 0.32 : 0.28,
      metalness: type === 'ottone' || type === 'lamiera' ? 0.85 : type === 'ossidiana' ? 0.65 : 0.12
    });
  },

  buildGothicArch(width, height, depth, mat) {
    const shape = new THREE.Shape();
    const hw = width / 2;
    shape.moveTo(-hw, 0); shape.lineTo(-hw, height * 0.65);
    shape.quadraticCurveTo(-hw, height, 0, height * 1.15);
    shape.quadraticCurveTo(hw, height, hw, height * 0.65);
    shape.lineTo(hw, 0); shape.lineTo(hw - 0.6, 0);
    shape.lineTo(hw - 0.6, height * 0.62);
    shape.quadraticCurveTo(hw - 0.6, height * 0.9, 0, height * 1.02);
    shape.quadraticCurveTo(-hw + 0.6, height * 0.9, -hw + 0.6, height * 0.62);
    shape.lineTo(-hw + 0.6, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1 });
    return new THREE.Mesh(geo, mat);
  }
};
