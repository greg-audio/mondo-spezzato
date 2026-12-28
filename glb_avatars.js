window.GLBSystem = {
  loader: typeof THREE !== 'undefined' && THREE.GLTFLoader ? new THREE.GLTFLoader() : null,
  mixers: [],
  baseUrl: 'https://' + String.fromCharCode(114,97,119,46,103,105,116,104,117,98,117,115,101,114,99,111,110,116,101,110,116,46,99,111,109) + '/mrdoob/three.js/r128/examples/models/gltf/',

  attachRealModel(targetGroup, dna) {
    if (!this.loader) return;
    const sil = dna.silhouette || (dna.isArtifact ? 'automa' : 'umana');
    const file = (sil === 'automa' || sil === 'golem')
      ? 'RobotExpressive/RobotExpressive.glb'
      : (sil === 'elfica' ? 'Xbot.glb' : 'Soldier.glb');

    this.loader.load(this.baseUrl + file, (gltf) => {
      const labelSprite = targetGroup.children.find(c => c.isSprite);
      while (targetGroup.children.length > 0) targetGroup.remove(targetGroup.children[0]);

      const model = gltf.scene;
      const scaleFix = (sil === 'automa' || sil === 'golem') ? 0.55 : 1.45;
      model.scale.set(scaleFix, scaleFix, scaleFix);
      if (file === 'Soldier.glb') model.rotation.y = Math.PI;

      const accent = new THREE.Color(dna.color || '#ffd700');
      model.traverse(node => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
          if (node.material) {
            node.material = node.material.clone();
            node.material.emissive = accent;
            node.material.emissiveIntensity = 0.14;
          }
        }
      });

      targetGroup.add(model);
      if (labelSprite) targetGroup.add(labelSprite);

      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(model);
        const idleClip = gltf.animations.find(a => /idle/i.test(a.name)) || gltf.animations[0];
        const walkClip = gltf.animations.find(a => /walk|run/i.test(a.name)) || gltf.animations[1] || idleClip;
        const idleAct = mixer.clipAction(idleClip);
        const walkAct = mixer.clipAction(walkClip);
        idleAct.play();
        targetGroup.userData.glbMixer = mixer;
        targetGroup.userData.idleAct = idleAct;
        targetGroup.userData.walkAct = walkAct;
        this.mixers.push({ mixer, group: targetGroup });
      }
    });
  },

  updateAll(delta) {
    this.mixers.forEach(m => m.mixer.update(delta));
  }
};
