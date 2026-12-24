document.getElementById('pretend').onclick = function () {
  var db; try { db = JSON.parse(sessionStorage.getItem(IV_TRY.KEY)); } catch (e) { db = null; }
  db = db || { me: null, profile: {}, apps: [], requests: [], mine: [], ledger: [], tickets: [], stage: 'new', n: 1 };
  db.paid = true; if (db.me) { db.me.plan = 'member'; db.me.founding = true; }
  sessionStorage.setItem(IV_TRY.KEY, JSON.stringify(db)); location.href = 'thanks.html';
};
