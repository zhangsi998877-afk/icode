const BASE = "http://127.0.0.1:8080";
for (const gid of ["26117711","26137711"]) {
  for (let i=0;i<2;i++) {
    const r = await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId="+gid });
    const j = await r.json();
    console.log(gid, "->", j.data.gameName, "max", j.data.maxLevel, "id", j.data.gameId);
  }
}
