export default {
  worker: { format: "es" },
  server: { allowedHosts: [".e2b.app"] },
  build: {
    rollupOptions: {
      input: [
        "index.html",
        "mech.html",
        "sea.html",
        "reef.html",
        "desert.html",
        "narrows.html",
        "lair.html",
        "carrier.html",
        "magnetar.html",
        "tunnel.html",
        "root-collapse.html",
        "ashfall.html",
        "ruins.html",
        "steel.html",
        "whiteout.html",
        "roll.html",
        "specimens-view.html",
      ],
    },
  },
};
