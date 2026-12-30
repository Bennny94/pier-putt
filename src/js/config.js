/* Where phones meet for a shared game. Both are free public relays; each phone uses both, so one can be down.
   multiplayer:false hides joining, for places that block live connections (such as a Claude page). */
window.PP = window.PP || {};
window.PP.config = {
  multiplayer: true,
  room: false, // true on the Claude page, where phones meet in the page's own room instead
  page: "",
  relays: ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"],
  topic: "pier-putt/v1",
};
