// 2.1: cloud sharing. Talks only to api.github.com, and only to the coach's "devices" folder in the repo you connected.
function swcCloud(msg) {
  const repo = String(msg.repo || ''), path = String(msg.path || ''), method = msg.method === 'PUT' ? 'PUT' : 'GET';
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo) || !/^(|devices|devices\/[A-Za-z0-9_-]+\.json)$/.test(path)) return Promise.resolve({ status: 0, err: 'bad request' });
  const isFile = /\.json$/.test(path);
  return fetch('https://api.github.com/repos/' + repo + (path ? '/contents/' + path : ''), {
    method, cache: 'no-store', credentials: 'omit',
    headers: { Authorization: 'Bearer ' + msg.token, Accept: isFile && method === 'GET' ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: method === 'PUT' ? JSON.stringify(msg.body) : undefined
  }).then(async r => {
    let j = null; try { j = await r.json(); } catch (e) { /* empty answer */ }
    if (!path && j) j = { private: j.private };                                       // connecting: all we need to know
    else if (method === 'PUT') j = null;
    else if (Array.isArray(j)) j = j.map(f => ({ name: f.name, sha: f.sha }));
    return { status: r.status, json: j };
  }).catch(e => ({ status: 0, err: String(e.message || e) }));
}
