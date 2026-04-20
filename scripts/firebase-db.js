(function(){
  const cfg = (window.CONFIG && window.CONFIG.firebase) || null;
  const fallback = {
    enabled:false,
    ready: async()=>false,
    loadUserData: async()=>null,
    saveUserData: async()=>false,
    createOrder: async()=>({ok:false}),
    loadOrders: async()=>[],
    createLinkRequest: async()=>({ok:false}),
    subscribeOrder: ()=>()=>{}
  };
  if(!cfg || !cfg.apiKey){ window.argosDb = fallback; return; }

  function boot(){
    if(!(window.firebase && window.firebase.apps)) throw new Error('Firebase SDK não carregado.');
    if(!window.firebase.apps.length) window.firebase.initializeApp(cfg);
    return window.firebase;
  }
  function ref(path){ return boot().database().ref(path); }
  function clean(v){ return JSON.parse(JSON.stringify(v)); }

  window.argosDb = {
    enabled:true,
    ready: async()=>!!boot(),
    async loadUserData(discordId){
      if(!discordId) return null;
      const snap = await ref(`siteUsers/${discordId}`).get();
      return snap.exists() ? snap.val() : null;
    },
    async saveUserData(discordId, payload){
      if(!discordId) return false;
      await ref(`siteUsers/${discordId}`).update(clean(payload));
      return true;
    },
    async createOrder(discordId, payload){
      const ordersRef = ref(`siteOrders/${discordId}`);
      const child = ordersRef.push();
      const orderId = child.key;
      await child.set(clean({
        ...payload,
        orderId,
        status: 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }));
      return { ok:true, orderId, path:`siteOrders/${discordId}/${orderId}` };
    },
    async loadOrders(discordId){
      if(!discordId) return [];
      const snap = await ref(`siteOrders/${discordId}`).get();
      const value = snap.exists() ? snap.val() : {};
      return Object.values(value || {}).sort((a,b)=> new Date(b.createdAt||0)-new Date(a.createdAt||0));
    },
    async createLinkRequest(discordId, payload){
      if(!discordId) return { ok:false };
      const data = clean({
        ...payload,
        status: payload.status || 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      await ref(`linkRequests/${discordId}`).set(data);
      await ref(`siteUsers/${discordId}/gameLink`).update({
        gameId: payload.gameId || '',
        code: payload.code || '',
        confirmed: false,
        status: 'pending',
        requestedAt: new Date().toISOString()
      });
      return { ok:true };
    },
    subscribeOrder(discordId, orderId, callback){
      const orderRef = ref(`siteOrders/${discordId}/${orderId}`);
      const handler = orderRef.on('value', snap => callback(snap.exists() ? snap.val() : null));
      return ()=> orderRef.off('value', handler);
    }
  };
})();