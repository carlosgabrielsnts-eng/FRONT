window.CONFIG = {
  app: {
    name: "Argos RJ",
    frontendUrl: "https://argosrj.netlify.app",
    backendUrl: "https://carara.onrender.com/",
    discordCallbackPath: "/auth/discord/callback"
  },
  discord: {
    clientId: "1489509789305405600",
    redirectUri: (window.location.origin || "https://argosrj.netlify.app") + "/auth/discord/callback",
    scope: "identify email"
  },
  firebase: {
    apiKey: "AIzaSyCXV_Z5VdS0RpKs9DvjSh60b4qsuxEGTbY",
    authDomain: "base-mods-97da8.firebaseapp.com",
    databaseURL: "https://base-mods-97da8-default-rtdb.firebaseio.com",
    projectId: "base-mods-97da8",
    storageBucket: "base-mods-97da8.firebasestorage.app",
    messagingSenderId: "661353182163",
    appId: "1:661353182163:web:e9ad77bbb2a1eee9c0f526"
  },
  links: {
    discordInvite: "https://discord.gg/mtzEFsTJYw"
  },
  coupons: {
    ARGOS50: 50
  }
};