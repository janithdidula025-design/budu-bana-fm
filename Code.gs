// Project Settings > Script Properties: USER, PASS, REPO (username/repo), TOKEN
function doPost(e) {
  const P = PropertiesService.getScriptProperties().getProperties();
  const lock = LockService.getScriptLock();
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.user !== P.USER || q.pass !== P.PASS) { Utilities.sleep(2000); throw new Error('Username හෝ password වැරදියි.'); }
    lock.waitLock(30000);
    const file = gh(P, 'schedule.json');
    let list = JSON.parse(Utilities.newBlob(Utilities.base64Decode(file.content.replace(/\n/g, ''))).getDataAsString('UTF-8'));
    if (q.action === 'add') {
      const path = 'audio/' + Date.now() + '.mp3';
      gh(P, path, 'put', { message: 'add ' + path, content: q.content });
      list.push({ file: path, title: q.title, time: q.time, duration: q.duration });
      save(P, list, file.sha);
    } else if (q.action === 'remove') {
      const found = list.some(x => x.file === q.file);
      list = list.filter(x => x.file !== q.file);
      save(P, list, file.sha);
      if (found && /^audio\/\d+\.mp3$/.test(q.file))
        gh(P, q.file, 'delete', { message: 'remove ' + q.file, sha: gh(P, q.file).sha });
    }
    return out({ list: list });
  } catch (err) {
    return out({ error: err.message });
  } finally {
    lock.releaseLock();
  }
}
function save(P, list, sha) {
  gh(P, 'schedule.json', 'put', { message: 'update schedule', sha: sha, content: Utilities.base64Encode(JSON.stringify(list), Utilities.Charset.UTF_8) });
}
function gh(P, path, method, body) {
  const r = UrlFetchApp.fetch('https://api.github.com/repos/' + P.REPO + '/contents/' + path, {
    method: method || 'get', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + P.TOKEN },
    payload: body ? JSON.stringify(body) : undefined
  });
  if (r.getResponseCode() >= 300) throw new Error('GitHub error ' + r.getResponseCode());
  return JSON.parse(r.getContentText());
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
