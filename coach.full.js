(function(){
"use strict";
if(window.__swCoach){const h0=document.getElementById("sw-coach-host");if(h0){h0.style.display="";}return;}

// ===== shim.js =====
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
// Scapewatch Coach (phone bookmarklet): stands in for the Chrome extension APIs.
// Saved data lives in this browser's IndexedDB for play.scapewatch.com (its own database, separate from the game's).
const chrome = (function () {
  const DB = 'swcoach-mobile', ST = 'kv';
  let cache = null, dbp = null;
  const openDb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const ready = openDb().then(db => new Promise(res => {
    cache = {};
    const tx = db.transaction(ST, 'readonly'), s = tx.objectStore(ST), rq = s.openCursor();
    rq.onsuccess = () => { const c = rq.result; if (c) { cache[c.key] = c.value; c.continue(); } else res(); };
    rq.onerror = () => res();
  })).catch(() => { cache = cache || {}; });
  const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const pick = keys => {
    if (keys === null || keys === undefined) return clone(cache);
    if (typeof keys === 'string') keys = [keys];
    const out = {};
    if (Array.isArray(keys)) keys.forEach(k => { if (k in cache) out[k] = clone(cache[k]); });
    else Object.keys(keys).forEach(k => { out[k] = k in cache ? clone(cache[k]) : keys[k]; });
    return out;
  };
  const write = (obj, del) => openDb().then(db => {
    const tx = db.transaction(ST, 'readwrite'), s = tx.objectStore(ST);
    if (del) del.forEach(k => s.delete(k)); else Object.keys(obj).forEach(k => s.put(clone(obj[k]), k));
  }).catch(e => console.warn('SWC mobile storage', e));
  const local = {
    get: (keys, cb) => { ready.then(() => cb && cb(pick(keys))); },
    set: (obj, cb) => { ready.then(() => { Object.assign(cache, clone(obj)); write(obj); cb && cb(); }); },
    remove: (keys, cb) => { ready.then(() => { keys = [].concat(keys); keys.forEach(k => delete cache[k]); write(null, keys); cb && cb(); }); }
  };
  // No Chrome sync on the phone page: sync calls just do nothing (the computer's Coach keeps its own data).
  const sync = { get: (k, cb) => { cb && cb({}); }, set: (o, cb) => { cb && cb(); }, remove: (k, cb) => { cb && cb(); } };
  return {
    storage: { local, sync, onChanged: { addListener() {} } },
    runtime: {
      lastError: undefined,
      getManifest: () => ({ version: '2.7.0-phone' }),
      onMessage: { addListener() {} },
      sendMessage(msg, cb) {
        if (msg && msg.type === 'swc-cloud') { swcCloud(msg).then(r => cb && cb(r)); return; }
        // desktop notifications -> the phone's own notification (only if allowed), else nothing
        try {
          if (msg && msg.type === 'swc-notify' && window.Notification && Notification.permission === 'granted') new Notification('Scapewatch Coach: ' + (msg.title || ''), { body: msg.message || '' });
        } catch (e) { /* ignore */ }
      }
    }
  };
})();


// ===== worlddata.js =====
// Scapewatch map data: banks, real bank-to-bank walking distances, nodes (from the game files, 2026-10-02).
const SW_WORLDDATA = "# banks (index|name|x,y)\nB0|Archrest Bank|-1662,-3764\nB1|Battlefrost Bank|-4195,-4375\nB2|Breakwood Bank|776,-2360\nB3|Cropshore Bank|-3311,-1057\nB4|Driftmast Bank|3973,-3817\nB5|Drypocket Bank|3362,3408\nB6|Duneridge Bank|3176,1287\nB7|Dustclaw Bank|3712,4254\nB8|Farmhold Bank|-3532,1313\nB9|Farnorth Bank|2881,-4465\nB10|Fernstead Bank|-757,-1967\nB11|Frostgate Bank|-7812,-4164\nB12|Gallowfrost Bank|4948,-4202\nB13|Giantkeep Bank|-940,268\nB14|Gilshore Bank|-2790,3257\nB15|Glowrock Bank|6262,-3777\nB16|Grainrock Bank|-3546,67\nB17|Grimstone Bank|4579,-1500\nB18|Highroot Bank|-6268,2669\nB19|Hillfarm Bank|-1887,241\nB20|Icecap Bank|-2360,-3885\nB21|Icelock Bank|3205,-4211\nB22|Icemast Bank|-3193,-3530\nB23|Icevein Bank|-6065,-2041\nB24|Ironice Bank|-1096,-3156\nB25|Kindleholm Bank|7319,-4394\nB26|Lastlight Bank|7937,-4163\nB27|Littlecamp Bank|-7901,1861\nB28|Longha Bank|2179,-234\nB29|Merryholm Bank|-2162,-4394\nB30|Peakwatch Bank|268,-4320\nB31|Pebblehill Bank|3079,-1774\nB32|Pinegap Bank|779,-3645\nB33|Pinewrap Bank|4144,-2952\nB34|Redhelm Bank|-7460,-2434\nB35|Reefrun Bank|3093,-749\nB36|Ridgemill Bank|-3943,-480\nB37|Ridgetop Bank|-7284,3788\nB38|Riverwatch Bank|-2289,890\nB39|Ruincamp Bank|7318,1431\nB40|Sandport Bank|449,4375\nB41|Sandscale Bank|1837,1950\nB42|Seasonfort Bank|6014,-2481\nB43|Shadeshore Bank|7915,-2271\nB44|Shiverhaven Bank|4680,-3500\nB45|Shortha Northbank|-905,2044\nB46|Shortha Southbank|-1346,2969\nB47|Snowthorn Bank|-4356,-3079\nB48|Sootstep Bank|6990,3545\nB49|Splitstone Bank|-46,-3644\nB50|Stillbark Bank|225,-1412\nB51|Stillport Bank|4634,-4178\nB52|Tidefield Bank|-2141,-242\nB53|Timberchill Bank|-3587,-2913\nB54|Veilbridge Bank|7071,-783\nB55|Wanderrest Bank|-6860,561\nB56|Windhollow Bank|-5935,-3292\nB57|Winteredge Bank|6718,-2752\nB58|Woodgap Bank|-2265,-2707\nB59|Woodwater Bank|-1861,-1512\n# bank-to-bank real path, in TENS of px. Row D<i> lists distances from bank i to banks i+1..59 in order (matrix is symmetric).\nD0|297,421,390,584,1186,954,1333,737,505,301,787,696,607,889,853,874,880,1142,587,71,573,166,710,202,979,1035,1283,769,112,215,618,254,654,677,795,474,1456,622,1197,1094,1054,834,1055,661,779,864,325,1415,171,423,658,544,243,1054,968,492,897,251,382\nD1|601,373,881,1293,1192,1362,719,803,445,622,993,623,872,1150,856,1150,1125,569,230,870,134,550,493,1276,1332,1220,1007,301,513,876,551,951,513,1036,457,1392,602,1435,1091,1061,1131,1352,958,776,845,150,1654,468,581,955,526,201,1351,805,326,1194,265,396\nD2|556,438,826,595,974,669,363,164,1007,550,423,740,708,810,551,1074,428,492,429,467,932,249,834,840,1220,409,511,359,276,232,378,897,437,598,1388,505,839,910,694,558,779,515,595,682,552,1057,307,227,512,406,477,775,1038,711,621,334,311\nD3|980,921,855,990,348,901,400,703,1092,296,501,1249,486,1008,754,199,323,970,263,629,452,1376,1380,895,857,394,602,734,650,918,594,894,86,1068,234,1286,719,689,1099,1320,1058,404,477,250,1348,565,422,1055,156,192,1316,711,407,1162,275,312\nD4|1044,831,1188,1109,162,603,1372,110,863,1177,267,1249,585,1514,866,656,128,750,1294,548,393,449,1658,644,651,397,341,327,363,1262,518,1036,1828,944,861,1224,929,464,558,81,1035,1120,910,1094,411,606,75,846,828,659,1476,1076,398,752,738\nD5|231,178,812,1039,990,1621,1111,726,744,934,954,572,1113,740,1237,1105,1188,1432,1076,1068,1056,1334,420,1276,1044,697,937,792,1512,664,955,1484,722,536,352,291,766,992,1110,518,544,1168,582,1015,852,1121,793,1109,666,1177,1325,835,1048,933\nD6|377,746,810,760,1554,931,658,750,758,886,391,1151,672,1030,876,1064,1364,845,894,882,1295,190,1045,813,512,707,612,1444,484,887,1468,654,455,477,179,593,819,899,452,541,1101,520,785,621,910,725,1042,591,1110,1258,661,930,845\nD7|885,1188,1098,1693,1258,797,776,1085,1026,719,1145,812,1308,1254,1259,1504,1189,1221,1207,1366,567,1379,1191,844,1084,939,1584,811,1027,1516,793,676,350,362,919,1144,1257,589,601,1240,721,1163,999,1268,864,1180,808,1248,1397,988,1120,1004\nD8|1038,581,1029,1224,317,229,1364,139,1104,429,257,671,1104,608,617,653,1498,1486,548,841,742,858,840,809,1023,713,1001,381,721,188,1180,542,583,1205,1427,1187,299,288,598,1242,763,528,1186,261,537,1306,364,755,1269,584,469\nD9|528,1294,223,787,1102,380,1173,622,1439,791,577,74,672,1216,470,507,562,1583,622,572,319,371,249,398,1184,550,960,1753,869,951,1202,906,574,669,240,959,1045,832,1169,333,543,183,770,750,770,1402,998,509,674,663\nD10|851,715,334,650,872,721,713,986,338,370,596,315,776,126,999,1004,1130,572,391,334,439,297,541,742,599,484,1300,416,1001,822,791,721,942,678,506,593,395,1219,239,138,677,317,320,938,946,555,784,180,154\nD11|1481,997,1204,1639,1063,1561,1094,900,719,1359,657,440,906,1766,1821,1110,1419,790,1002,1287,1041,1388,406,1446,726,1283,933,1848,1422,1392,1568,1790,1447,1106,1176,471,2050,958,986,1444,857,545,1786,696,294,1632,708,761\nD12|976,1297,172,1361,582,1626,978,764,182,859,1403,657,299,354,1770,754,762,508,452,437,474,1371,629,1148,1940,1056,766,1335,1040,369,463,180,1147,1232,1019,998,520,720,39,957,936,564,1587,1184,303,860,848\nD13|362,1122,456,870,721,95,550,856,502,922,430,1255,1242,866,720,621,637,596,560,781,883,757,333,1039,149,1092,526,495,961,1182,939,210,295,544,1154,543,285,938,156,476,1178,681,701,1024,361,245\nD14|1444,361,1110,478,363,827,1178,764,839,749,1578,1565,699,846,898,956,919,883,1103,935,1079,534,849,330,1186,433,589,1284,1505,1261,316,227,752,1248,861,607,1260,400,693,1312,585,908,1347,680,564\nD15|1504,410,1770,1124,923,340,1018,1562,815,149,195,1915,850,918,664,548,594,383,1529,589,1296,2084,1205,594,1200,902,196,290,337,1172,1256,1177,826,678,836,195,1110,1095,392,1731,1343,131,1019,1007\nD16|1246,559,397,809,1244,746,651,791,1638,1626,595,982,880,997,980,948,1164,747,1141,518,767,327,1324,683,726,1346,1567,1326,440,429,734,1385,902,667,1325,399,675,1449,399,864,1409,719,606\nD17|1504,872,952,689,1017,1483,798,545,532,1648,484,953,692,288,623,264,1449,255,1042,1821,952,448,835,537,243,469,653,805,891,1102,665,707,582,606,856,1028,456,1464,1262,311,884,806\nD18|662,1077,1506,1012,690,1062,1903,1892,220,1249,1151,1266,1249,1217,1433,784,1410,789,368,596,1590,805,993,1614,1836,1595,707,624,1005,1652,1172,936,1594,668,946,1716,430,904,1677,991,877\nD19|524,858,460,828,432,1257,1245,806,722,594,639,598,562,783,791,759,235,975,80,1108,542,511,963,1184,941,224,310,448,1170,544,288,940,62,390,1180,622,607,1026,362,246\nD20|644,97,646,274,1050,1105,1219,841,94,283,688,325,725,610,867,409,1391,557,1269,1041,1007,904,1126,731,725,800,258,1487,242,498,728,479,178,1123,902,424,968,187,317\nD21|736,1283,538,466,521,1649,690,641,387,440,316,467,1250,618,1027,1820,936,933,1270,975,536,629,203,1026,1112,898,1165,401,607,144,837,816,731,1468,1064,470,741,729\nD22|582,359,1143,1198,1154,873,167,379,742,418,818,547,901,348,1326,494,1302,985,950,998,1219,824,669,737,195,1520,335,447,822,417,115,1218,839,361,1061,131,262\nD23|830,1691,1745,701,1343,717,930,1212,969,1313,156,1371,654,877,807,1773,1162,1207,1493,1714,1375,921,908,399,1866,886,910,1372,785,473,1710,290,244,1556,636,690\nD24|945,998,1204,659,292,233,526,223,624,796,686,538,1376,502,1088,919,890,803,1025,630,603,689,448,1306,138,253,627,392,374,1023,1019,609,866,229,214\nD25|75,2048,983,1048,794,681,724,516,1659,722,1429,2217,1337,726,1333,1035,329,398,462,1305,1389,1306,959,808,968,322,1242,1224,524,1863,1472,264,1148,1135\nD26|2036,971,1102,847,669,777,504,1712,710,1417,2205,1326,689,1322,1024,318,322,519,1294,1378,1360,922,862,957,378,1230,1278,487,1851,1526,224,1175,1152\nD27|1390,1288,1408,1388,1355,1570,801,1550,927,280,735,1732,1022,1135,1754,1975,1732,849,836,1070,1794,1309,1073,1732,806,1085,1858,447,922,1817,1130,1015\nD28|856,624,324,517,509,1304,483,892,1562,749,572,580,285,686,908,711,547,635,958,711,595,432,721,705,884,699,1205,1118,751,740,655\nD29|252,703,340,728,682,880,480,1461,629,1282,1111,1076,908,1129,729,795,872,328,1501,256,517,726,550,248,1127,972,495,971,257,388\nD30|444,129,475,893,621,687,1580,708,1024,1124,908,654,876,474,809,895,540,1242,174,456,472,597,458,869,1182,706,717,433,418\nD31|368,206,1177,176,769,1558,678,578,904,608,384,606,409,768,854,829,796,447,308,421,581,754,598,1204,988,448,610,531\nD32|400,934,545,734,1529,645,948,1049,804,579,800,406,734,819,581,1166,83,366,403,546,499,799,1176,747,642,423,411\nD33|1276,350,953,1742,863,639,1055,757,220,442,428,953,1038,930,872,484,493,439,767,855,436,1388,1089,284,711,689\nD34|1336,620,972,828,1738,1254,1286,1458,1680,1340,1001,1001,363,1943,850,876,1337,750,436,1676,386,208,1522,600,655\nD35|934,1722,842,543,927,629,421,647,584,904,991,990,761,621,468,594,742,916,636,1362,1150,489,772,692\nD36|1101,268,1324,755,725,1138,1360,1112,440,511,332,1385,649,461,1109,194,275,1356,745,432,1202,358,396\nD37|906,1904,1170,1307,1925,2147,1905,1020,995,1243,1966,1482,1246,1904,979,1258,2030,619,1093,1988,1303,1188\nD38|1090,524,490,1046,1267,1024,206,277,479,1152,613,370,1022,114,426,1216,544,637,1109,435,316\nD39|882,595,437,593,935,880,964,1391,230,1028,870,794,1143,1316,233,1538,1550,473,1172,1093\nD40|299,1038,1264,1295,322,255,971,929,1036,779,1304,596,912,1015,912,1128,1107,850,733\nD41|741,967,996,288,372,934,659,880,717,1006,559,875,727,946,1091,810,815,699\nD42|254,533,1012,1087,1111,664,666,676,392,949,1036,234,1570,1270,97,892,870\nD43|627,1231,1315,1330,826,885,894,486,1167,1255,391,1788,1489,165,1112,1089\nD44|1112,1197,984,1163,485,676,146,923,901,728,1553,1149,467,825,812\nD45|193,652,948,714,458,1110,278,592,1013,663,809,1081,533,417\nD46|723,1031,803,542,1195,348,664,1097,652,881,1167,619,504\nD47|1597,494,531,981,404,81,1330,652,175,1176,244,309\nD48|1247,1089,1020,1220,1535,464,1605,1754,703,1392,1313\nD49|364,487,505,414,883,1133,662,726,341,328\nD50|686,270,451,891,894,688,737,316,223\nD51|924,901,586,1551,1149,326,825,811\nD52|345,1163,627,564,1009,321,205\nD53|1250,725,247,1100,166,234\nD54|1674,1484,269,1106,1084\nD55|501,1633,891,829\nD56|1333,412,470\nD57|955,932\nD58|128\n# nodes: name|type|x,y|nearest bank index|walk px to it|skills (code+tierMin-tierMax)\nCropshore Seaside|S|-2965,-935|3|371|Fi0-8\nDrypocket Stream|S|2759,3019|5|821|Fi0-2\nDustclaw Pool|S|3445,4217|7|274|Fi0-5\nFarmhold Seaside|S|-3670,2340|8|1074|Fi0-8\nGiantkeep Seaside|S|-928,631|13|363|Fi0-8\nGilshore Seaside|S|-3060,3298|14|273|Fi0-8\nHighroot Pool|S|-5520,2899|18|840|Fi0-5\nHighroot Seaside|S|-4409,2893|18|2092|Fi0-8\nIcemast Lake|S|-3309,-3811|22|367|Fi0-8\nIcevein Stream|S|-6676,-1123|23|1123|Fi0-2\nLongha Seaside|S|3594,-26|28|1541|Fi0-8\nReefrun Pool|S|3607,-881|35|547|Fi0-5\nRuincamp Seaside|S|7460,1546|39|198|Fi0-8\nSandport Inlet|S|7,3792|40|934|Fi0-5\nSandport Stream|S|1908,4476|40|1576|Fi0-2\nSandscale Lake|S|1099,1635|41|1652|Fi0-8\nSandscale Pool|S|994,2443|41|988|Fi0-5\nSandscale Sea|S|786,1219|41|1765|Fi0-10\nShortha Northsea|S|-947,1608|45|449|Fi0-10\nShortha Southsea|S|-1408,3377|46|415|Fi0-10\nStillbark Sea|S|264,-1331|50|90|Fi0-10\nWanderrest Lake|S|-7234,390|55|506|Fi0-8\nWanderrest Pool|S|-7813,-269|55|1816|Fi0-5\nWanderrest Stream|S|-5963,749|55|1028|Fi0-2\nWoodwater Seaside|S|-2015,-1395|59|207|Fi0-8\nReefrun Shore|S|2803,-396|35|469|Fi5-10\nVeilbridge Shore|S|7277,32|54|938|Fi5-10\nLastlight Coast|S|8113,-3629|26|571|Fi6-10\nRuincamp Coast|S|7953,1938|39|880|Fi6-10\nShadeshore Coast|S|7850,-2491|43|250|Fi6-10\nSootstep Coast|S|7862,2811|48|1200|Fi6-10\nWinteredge Coast|S|7465,-3177|57|1132|Fi6-10\nBreakwood Mine|S|1757,-2644|2|1306|Mi0-8\nDrypocket Vein|S|4350,3147|5|1298|Mi0-5\nDuneridge Vein|S|2844,2056|6|1412|Mi0-5\nDustclaw Mine|S|4320,4285|7|644|Mi0-8\nFrostgate Shaft|S|-7439,-3226|11|1553|Mi0-10\nGallowfrost Vein|S|5584,-3859|12|838|Mi0-5\nGilshore Quarry|S|-1972,3331|14|850|Mi0-2\nHighroot Mine|S|-5075,2216|18|1714|Mi0-8\nIcevein Mine|S|-5957,-1114|23|1243|Mi0-8\nIcevein Vein|S|-5813,-2134|23|269|Mi0-5\nIronice Quarry|S|-658,-2923|24|586|Mi0-2\nLastlight Mine|S|7912,-4299|26|138|Mi0-8\nRedhelm Vein|S|-7694,-2398|34|330|Mi0-5\nRidgeside Vein|S|-4706,-1345|36|1454|Mi0-5\nRidgetop Mine|S|-5392,4250|37|2402|Mi0-8\nSandport Mine|S|1039,3936|40|940|Mi0-8\nSandscale Vein|S|1776,2276|41|332|Mi0-5\nSnowthorn Shaft|S|-5172,-4415|47|1749|Mi0-10\nSnowthorn Vein|S|-4633,-3432|47|540|Mi0-5\nWindhollow Quarry|S|-6523,-3314|56|601|Mi0-2\nWindhollow Vein|S|-6395,-4268|56|2262|Mi0-5\nLittlecamp Crater|S|-7337,958|27|1481|Mi5-10\nRidgeside Outcrop|S|-4869,-541|36|998|Mi5-8\nRuincamp Crater|S|5954,1271|39|1486|Mi5-10\nSootstep Crater|S|5211,3561|48|2423|Mi5-10\nGrimstone Ledge|S|5528,-1721|17|1501|Mi8-10\nSootstep Ledge|S|7044,2613|48|1125|Mi8-10\nBreakwood Grove|S|751,-2552|2|408|Fo0-8\nDrypocket Thicket|S|3754,3430|5|393|Fo0-5\nDrypocket Wilds|S|3497,2450|5|987|Fo0-10\nDuneridge Patch|S|3179,1710|6|668|Fo0-2\nFernstead Thicket|S|-1005,-2029|10|284|Fo0-5\nGilshore Grove|S|-2408,3317|14|395|Fo0-8\nHighroot Grove|S|-5205,2546|18|1730|Fo0-8\nLittlecamp Patch|S|-6913,2309|18|1123|Fo0-2\nPebblehill Patch|S|2868,-1746|31|213|Fo0-2\nPebblehill Thicket|S|3451,-1939|31|462|Fo0-5\nPinewrap Wilds|S|4450,-3160|33|421|Fo0-10\nReefrun Wilds|S|3586,-1149|35|695|Fo0-10\nRidgemill Grove|S|-3621,-288|36|375|Fo0-8\nRiverwatch Meadow|S|-2034,783|38|277|Fo0-5\nRuincamp Wilds|S|6424,1535|39|1404|Fo0-10\nSandscale Wilds|S|2094,2686|41|808|Fo0-10\nSeasonfort Patch|S|5561,-2519|42|541|Fo0-2\nSootstep Grove|S|7481,3778|48|563|Fo0-8\nSplitstone Patch|S|-410,-3726|49|377|Fo0-2\nTimberchill Patch|S|-3165,-2676|53|484|Fo0-2\nWanderrest Patch|S|-6903,-213|55|799|Fo0-2\nWindhollow Thicket|S|-6798,-3029|56|967|Fo0-5\nWoodgap Patch|S|-2291,-2340|58|368|Fo0-2\nLittlecamp Hollows|S|-7902,2487|27|721|Fo5-10\nRidgetop Den|S|-5796,3998|37|1831|Fo5-8\nRidgetop Hollows|S|-7720,3747|37|457|Fo5-10\nSandport Den|S|1206,4301|40|1158|Fo5-8\nShadeshore Den|S|7787,-1876|43|656|Fo5-8\nSootstep Hollows|S|6173,3410|48|1482|Fo5-10\nWanderrest Den|S|-7397,-97|55|1130|Fo5-8\nBattlefrost Fragment|S|-3826,-4420|1|441|In0-2\nDriftmast Obelisk|S|3716,-3777|4|260|In0-10\nDrypocket Crystal|S|3752,3081|5|510|In0-5\nDuneridge Crystal|S|4308,1680|6|1337|In0-5\nDuneridge Rift|S|3986,1768|6|1022|In0-8\nDustclaw Fragment|S|4249,4457|7|587|In0-2\nFrostgate Fragment|S|-7252,-3999|11|798|In0-2\nGilshore Rift|S|-2554,3126|14|290|In0-8\nHighroot Crystal|S|-4807,3102|18|1638|In0-5\nHighroot Fragment|S|-5566,2496|18|1138|In0-2\nKindleholm Fragment|S|6643,-4484|25|698|In0-2\nLastlight Obelisk|S|8111,-3874|26|457|In0-10\nMerryholm Obelisk|S|-1852,-4306|29|545|In0-10\nPinegap Crystal|S|1097,-4045|32|512|In0-5\nRedhelm Fragment|S|-8142,-2017|34|856|In0-2\nRidgetop Rift|S|-6147,4065|37|1503|In0-8\nShortha Rift|S|-1881,1642|45|1331|In0-8\nSootstep Crystal|S|6935,4136|48|891|In0-5\nStillbark Obelisk|S|175,-912|50|734|In0-10\nVeilbridge Fragment|S|6658,-589|54|503|In0-2\nVeilbridge Rift|S|6571,-660|54|533|In0-8\nWindhollow Obelisk|S|-6450,-3783|56|772|In0-10\nWindhollow Rift|S|-5943,-4409|56|1784|In0-8\nWanderrest Vortex|S|-7902,342|55|1534|In5-10\nCropshore Field|S|-3277,-1332|3|278|Fa0-5\nFarmhold Plot|S|-3432,1351|8|107|Fa0-2\nFernstead Field|S|-775,-2333|10|366|Fa0-5\nFrostgate Greenhouse|S|-7427,-3786|11|556|Fa0-8\nGiantkeep Field|S|-1184,464|13|313|Fa0-5\nGiantkeep Orchard|S|17,-264|13|1154|Fa0-9\nGilshore Orchard|S|-3238,4410|14|1260|Fa0-9\nGilshore Plot|S|-2805,3326|14|71|Fa0-2\nGrainrock Field|S|-3487,357|16|323|Fa0-5\nHillfarm Garden|S|-1941,302|19|81|Fa0-5\nHillfarm Greenhouse|S|-2001,236|19|114|Fa0-8\nPebblehill Field|S|3147,-2176|31|643|Fa0-5\nPinegap Plot|S|1292,-4105|32|708|Fa0-2\nRedhelm Greenhouse|S|-7943,-2185|34|592|Fa0-8\nRidgemill Garden|S|-4028,-406|36|113|Fa0-5\nRidgeside Plot|S|-4606,-1140|36|1146|Fa0-2\nRiverwatch Field|S|-1952,646|38|416|Fa0-5\nSnowthorn Plot|S|-4376,-2521|47|762|Fa0-2\nStillbark Orchard|S|-327,-1262|50|583|Fa0-9\nTidefield Orchard|S|-2656,-39|52|563|Fa0-9\nWindhollow Greenhouse|S|-5433,-3012|56|596|Fa0-8\nWinteredge Plot|S|6411,-2480|57|514|Fa0-2\nReefrun Vineyard|S|3404,-1002|35|455|Fa5-8\nTidefield Vineyard|S|-2209,-175|52|95|Fa5-8\nFarmhold Conservatory|S|-4131,990|8|692|Fa8-9\nShortha Conservatory|S|-1587,1876|46|1216|Fa8-9\nDrypocket Alley|S|4121,3405|5|779|Pl0-2\nDuneridge Sting|S|3133,1128|6|165|Pl0-8\nDustclaw Hideout|S|3017,4416|7|741|Pl0-5\nFernstead Alley|S|-385,-1766|10|478|Pl0-2\nFrostgate Alley|S|-7701,-3833|11|358|Pl0-2\nGiantkeep Alley|S|-1301,-45|13|587|Pl0-2\nHighroot Sting|S|-6288,2318|18|2435|Pl0-8\nIcelock Hideout|S|3389,-4451|21|338|Pl0-5\nIcemast Hideout|S|-3542,-3589|22|367|Pl0-5\nKindleholm Hideout|S|6717,-4337|15|738|Pl0-5\nLastlight Alley|S|8161,-4169|26|224|Pl0-2\nLittlecamp Hideout|S|-7557,2470|27|1158|Pl0-5\nLongha Alley|S|1751,-774|28|960|Pl0-2\nLongha Racket|S|2439,-902|31|1583|Pl0-5\nLongha Underground|S|2472,-1034|31|1457|Pl0-10\nMerryholm Racket|S|-2186,-4365|29|38|Pl0-5\nNorthern Underground|S|2178,-3367|32|1506|Pl0-10\nPinegap Alley|S|548,-3661|32|233|Pl0-2\nRedhelm Hideout|S|-6850,-2702|34|882|Pl0-5\nReefrun Alley|S|3663,-677|35|600|Pl0-2\nRidgeside Alley|S|-4360,-2315|47|968|Pl0-2\nRidgeside Hideout|S|-6297,-322|55|1253|Pl0-5\nRidgetop Alley|S|-7353,4033|37|256|Pl0-2\nRuincamp Sting|S|6842,1846|39|669|Pl0-8\nSandport Underground|S|405,4441|40|79|Pl0-10\nSeasonfort Alley|S|6156,-2037|42|496|Pl0-2\nShiverhaven Alley|S|4346,-3647|44|365|Pl0-2\nShortha Alley|S|-1509,2230|46|933|Pl0-2\nShortha Hideout|S|135,2611|45|1387|Pl0-5\nShortha Sting|S|-715,2578|46|751|Pl0-8\nShortha Underground|S|-678,2638|46|759|Pl0-10\nStillport Hideout|S|4443,-4381|51|303|Pl0-5\nLongha Heist|S|2147,460|28|1185|Pl5-8\nShortha Heist|S|-1470,2690|46|315|Pl5-8\nLongha Syndicate|S|2309,984|6|1034|Pl8-10\nShortha Syndicate|S|-1140,2345|46|1357|Pl8-10\nArchrest Tavern|S|-1617,-3775|0|46|Bd0-5\nBattlefrost Tavern|S|-4275,-4364|1|81|Bd0-5\nDuneridge Campfire|S|3327,1434|6|211|Bd0-2\nDustclaw Inn|S|3593,4340|7|147|Bd0-5\nFarnorth Inn|S|2927,-4453|9|48|Bd0-5\nFrostgate Campfire|S|-7810,-4086|11|78|Bd0-2\nFrostgate Inn|S|-7891,-4124|11|89|Bd0-5\nGlowrock Court|S|6323,-3755|15|65|Bd0-10\nHighroot Court|S|-5978,2601|18|1641|Bd0-10\nIcecap Campfire|S|-2356,-3855|20|30|Bd0-2\nKindleholm Inn|S|7356,-4362|25|49|Bd0-5\nLastlight Campfire|S|7955,-4096|26|69|Bd0-2\nLittlecamp Tavern|S|-8047,2242|27|463|Bd0-5\nLongha Court|S|2070,-164|28|130|Bd0-10\nLongha Theatre|S|1551,-863|28|938|Bd0-8\nPeakwatch Tavern|S|221,-4298|30|52|Bd0-5\nRedhelm Campfire|S|-7713,-1772|34|760|Bd0-2\nRuincamp Campfire|S|7375,1375|39|80|Bd0-2\nSandport Theatre|S|310,4379|40|139|Bd0-8\nShortha Court|S|-877,1975|45|74|Bd0-10\nShortha Inn|S|-1379,2647|46|324|Bd0-5\nShortha Tavern|S|-340,2429|45|814|Bd0-5\nShortha Theatre|S|-968,1770|45|281|Bd0-8\nSootstep Campfire|S|7079,3459|48|124|Bd0-2\nSplitstone Campfire|S|-87,-3636|49|42|Bd0-2\nStillport Theatre|S|4604,-4134|51|53|Bd0-8\nWanderrest Campfire|S|-7043,99|55|497|Bd0-2\nWinteredge Campfire|S|6726,-2694|57|59|Bd0-2\nLongha Opera|S|1489,-780|28|886|Bd5-10\nRidgetop Opera|S|-7862,3261|37|1089|Bd5-10\nWindhollow Opera|S|-6423,-3938|56|919|Bd5-10\nLongha Amphitheatre|S|2177,-282|28|48|Bd8-10\nShiverhaven Amphitheatre|S|4642,-3491|44|39|Bd8-10\nBattlefrost Hearth|S|-4190,-4422|1|47|Co0-5\nDrypocket Spit|S|3326,3459|5|62|Co0-2\nDuneridge Hearth|S|3103,1253|6|81|Co0-5\nDustclaw Kitchen|S|3590,4103|7|194|Co0-8\nFarmhold Hearth|S|-3573,1278|8|54|Co0-5\nFarnorth Spit|S|2881,-4439|9|26|Co0-2\nFernstead Hearth|S|-698,-1951|10|61|Co0-5\nFrostgate Kitchen|S|-7906,-4046|11|151|Co0-8\nGallowfrost Kitchen|S|4893,-4178|12|60|Co0-8\nGiantkeep Hearth|S|-973,226|13|53|Co0-5\nGlowrock Bakery|S|6293,-3821|15|54|Co0-10\nGrainrock Hearth|S|-3663,42|16|120|Co0-5\nHighroot Spit|S|-5951,2790|18|998|Co0-2\nIcemast Kitchen|S|-3161,-3505|22|41|Co0-8\nIcevein Hearth|S|-6119,-2019|23|58|Co0-5\nIronice Kitchen|S|-1152,-3134|24|60|Co0-8\nKindleholm Hearth|S|7287,-4359|25|47|Co0-5\nLastlight Bakery|S|7969,-4130|26|46|Co0-10\nLongha Bakery|S|2157,-127|28|109|Co0-10\nLongha Hearth|S|2589,-1054|31|1507|Co0-5\nLongha Kitchen|S|2019,-259|28|162|Co0-8\nMerryholm Bakery|S|-2136,-4367|29|37|Co0-10\nPinegap Hearth|S|824,-3631|32|47|Co0-5\nRedhelm Bakery|S|-7413,-2395|34|61|Co0-10\nRidgemill Spit|S|-4125,-445|36|185|Co0-2\nRidgetop Spit|S|-7089,3836|37|203|Co0-2\nRiverwatch Kitchen|S|-2381,858|38|97|Co0-8\nRuincamp Spit|S|7365,1492|39|77|Co0-2\nSandport Bakery|S|325,4457|40|149|Co0-10\nSandscale Spit|S|1839,2008|41|58|Co0-2\nShadeshore Spit|S|7933,-2357|43|88|Co0-2\nShiverhaven Bakery|S|4707,-3531|44|41|Co0-10\nShortha Bakery|S|-1352,3201|46|234|Co0-10\nShortha Kitchen|S|-1347,3305|46|339|Co0-8\nSnowthorn Spit|S|-4354,-3044|47|35|Co0-2\nSootstep Spit|S|6949,3626|48|91|Co0-2\nSplitstone Spit|S|-26,-3629|49|25|Co0-2\nStillport Hearth|S|4588,-4186|51|47|Co0-5\nTidefield Spit|S|-2290,-213|52|152|Co0-2\nTimberchill Hearth|S|-3613,-2875|53|46|Co0-5\nWanderrest Spit|S|-6753,574|55|108|Co0-2\nWinteredge Kitchen|S|6690,-2717|57|45|Co0-8\nBattlefrost Smithy|S|-4137,-4398|1|62|Sm0-5\nDuneridge Smithy|S|3251,1359|6|104|Sm0-5\nDustclaw Foundry|S|3818,4247|7|106|Sm0-10\nFrostgate Anvil|S|-7994,-4051|11|214|Sm0-2\nGiantkeep Forge|S|-830,301|13|115|Sm0-8\nGilshore Anvil|S|-3192,4450|14|1273|Sm0-2\nGrainrock Anvil|S|-3672,137|16|146|Sm0-2\nIcevein Anvil|S|-6129,-1957|23|107|Sm0-2\nIronice Smithy|S|-1061,-3125|24|47|Sm0-5\nLastlight Anvil|S|7861,-4103|26|97|Sm0-2\nLongha Foundry|S|2170,322|28|1105|Sm0-10\nPebblehill Anvil|S|3137,-1768|31|58|Sm0-2\nPinegap Anvil|S|826,-3582|32|79|Sm0-2\nRidgeside Foundry|S|-6241,-289|55|1293|Sm0-10\nRidgetop Anvil|S|-7416,4105|37|355|Sm0-2\nRiverwatch Foundry|S|-2334,934|38|63|Sm0-10\nRuincamp Anvil|S|7260,1494|39|86|Sm0-2\nSandport Smithy|S|541,4451|40|119|Sm0-5\nShiverhaven Anvil|S|4753,-3444|44|92|Sm0-2\nShortha Foundry|S|-1091,2739|46|344|Sm0-10\nStillbark Anvil|S|111,-1357|50|127|Sm0-2\nSyndicate Foundry|S|-1140,2417|46|1309|Sm0-10\nBattlefrost Workbench|S|-4228,-4400|1|41|Cr0-2\nDrypocket Workbench|S|3433,3339|5|99|Cr0-2\nDuneridge Studio|S|3205,1193|6|98|Cr0-5\nDustclaw Workshop|S|3653,4195|7|83|Cr0-8\nFrostgate Workbench|S|-8019,-4091|11|219|Cr0-2\nGilshore Workbench|S|-2894,3235|14|106|Cr0-2\nIcecap Workbench|S|-2387,-3829|20|62|Cr0-2\nIcevein Workbench|S|-6204,-2009|23|182|Cr0-2\nLittlecamp Atelier|S|-7619,2443|27|1138|Cr0-10\nLongha Atelier|S|1379,-20|28|849|Cr0-10\nLongha Studio|S|2209,406|28|1099|Cr0-5\nLongha Workshop|S|1530,-124|28|673|Cr0-8\nPinegap Workbench|S|744,-3598|32|59|Cr0-2\nPinewrap Workshop|S|4110,-2925|33|43|Cr0-8\nRedhelm Workshop|S|-7520,-2461|34|66|Cr0-8\nRuincamp Workbench|S|7310,1511|39|80|Cr0-2\nSandport Studio|S|402,4302|40|87|Cr0-5\nSeasonfort Studio|S|5955,-2455|42|64|Cr0-5\nShortha Atelier|S|-1130,2831|46|256|Cr0-10\nShortha Workshop|S|-331,2101|45|580|Cr0-8\nSootstep Workbench|S|6857,3501|48|140|Cr0-2\nStillport Studio|S|4663,-4142|51|46|Cr0-5\nSyndicate Atelier|S|2310,1059|6|962|Cr0-10\nTidefield Workshop|S|-2295,-254|52|154|Cr0-8\nWindhollow Workbench|S|-5918,-3258|56|38|Cr0-2\nBattlefrost Sigil|S|-3537,-4428|1|760|Im0-2\nDrypocket Font|S|3142,3272|5|324|Im0-5\nDustclaw Font|S|4179,4059|7|1119|Im0-5\nFarmhold Conduit|S|-3699,1604|8|337|Im0-8\nFarnorth Font|S|2888,-4232|9|277|Im0-5\nFrostgate Sigil|S|-7583,-3993|11|292|Im0-2\nGilshore Arc|S|-3742,4397|14|1510|Im0-10\nGilshore Font|S|-2745,4040|14|958|Im0-5\nGlowrock Font|S|6409,-3771|15|147|Im0-5\nGrimstone Arc|S|4808,-1863|17|1230|Im0-10\nHighroot Font|S|-6677,2383|18|519|Im0-5\nKindleholm Sigil|S|6986,-4467|25|364|Im0-2\nLastlight Arc|S|7793,-3558|26|662|Im0-10\nLittlecamp Font|S|-7246,1730|27|712|Im0-5\nMerryholm Conduit|S|-2631,-4338|29|529|Im0-8\nRidgetop Arc|S|-7070,4167|37|739|Im0-10\nRuincamp Sigil|S|6766,1686|39|611|Im0-2\nSandport Sigil|S|861,4419|40|422|Im0-2\nSandscale Conduit|S|2159,2205|41|421|Im0-8\nSootstep Sigil|S|6754,3623|48|864|Im0-2\nVeilbridge Arc|S|7268,-507|54|377|Im0-10\nVeilbridge Conduit|S|7144,-661|54|146|Im0-8\nVeilbridge Font|S|6907,-798|54|173|Im0-5\nWanderrest Arc|S|-7424,202|55|833|Im0-10\nWindhollow Conduit|S|-6249,-4391|56|2084|Im0-8\nArchrest Cauldron|S|-1596,-3748|0|68|Br0-3\nBattlefrost Brewery|S|-4214,-4332|1|47|Br0-6\nDustclaw Apothecary|S|3774,4163|7|110|Br0-9\nFarmhold Brewery|S|-3623,1352|8|99|Br0-6\nFernstead Cauldron|S|-756,-1935|10|32|Br0-3\nFrostgate Cauldron|S|-7639,-4098|11|185|Br0-3\nHillfarm Cauldron|S|-1666,381|19|264|Br0-3\nIcelock Cauldron|S|3171,-4183|21|44|Br0-3\nLastlight Cauldron|S|7893,-4075|26|98|Br0-3\nLongha Apothecary|S|1589,473|28|1355|Br0-9\nLongha Brewery|S|3311,-21|28|1262|Br0-6\nPeakwatch Cauldron|S|247,-4269|30|55|Br0-3\nRedhelm Apothecary|S|-6916,-2691|34|871|Br0-9\nSandport Brewery|S|499,4278|40|109|Br0-6\nSandscale Cauldron|S|1933,1977|41|100|Br0-3\nShadeshore Cauldron|S|8114,-2286|43|202|Br0-3\nShiverhaven Apothecary|S|4662,-3464|44|40|Br0-9\nShortha Apothecary|S|-1041,1745|45|342|Br0-9\nShortha Brewery|S|-392,2529|45|913|Br0-6\nDustclaw Stalls|S|3808,4376|7|155|Ba0-4\nFernstead Stalls|S|-528,-2080|10|255|Ba0-4\nLongha Market|S|2681,156|28|638|Ba0-10\nPirate Market|S|4383,-4125|51|257|Ba0-10\nRedhelm Stalls|S|-7692,-2265|34|320|Ba0-4\nReefrun Stalls|S|2973,-573|35|224|Ba0-4\nRidgeside Stalls|S|-6400,-216|55|1108|Ba0-4\nRiverwatch Market|S|-2315,558|38|334|Ba0-10\nShortha Market|S|-360,2049|45|551|Ba0-10\nShortha Stalls|S|-2015,2342|46|992|Ba0-4\nLongha Shops|S|2391,-1066|31|1420|Ba5-9\nNorthern Shops|S|-2049,-3982|20|326|Ba5-9\nSandport Shops|S|610,4346|40|313|Ba5-9\nArchrest Survey|S|-1387,-3845|0|287|Di0-5\nDrypocket Survey|S|3366,3577|5|222|Di0-5\nFarmhold Survey|S|-3852,2037|8|823|Di0-5\nFrostgate Prospect|S|-7367,-4247|11|628|Di0-2\nFrostgate Survey|S|-7943,-3094|11|1341|Di0-5\nGallowfrost Prospect|S|5102,-4375|12|415|Di0-2\nGilshore Survey|S|-2640,3902|14|998|Di0-5\nHighroot Expedition|S|-6372,3275|18|1437|Di0-8\nHighroot Prospect|S|-4799,2715|18|2153|Di0-2\nIcelock Survey|S|3315,-4412|21|292|Di0-5\nIcemast Prospect|S|-2721,-3401|22|495|Di0-2\nIcevein Prospect|S|-5985,-1531|23|647|Di0-2\nLastlight Survey|S|7433,-3884|26|676|Di0-5\nPebblehill Survey|S|3703,-1991|31|1188|Di0-5\nPinegap Prospect|S|998,-3464|32|284|Di0-2\nRedhelm Prospect|S|-6592,-2391|23|978|Di0-2\nRidgeside Survey|S|-4229,-1873|47|1502|Di0-5\nRidgeside Venture|S|-5046,-1056|36|1436|Di0-10\nRidgetop Survey|S|-8124,3818|37|870|Di0-5\nRidgetop Venture|S|-6564,3698|37|770|Di0-10\nRiverwatch Prospect|S|-2470,1053|38|244|Di0-2\nSandport Expedition|S|630,3050|40|1423|Di0-8\nSootstep Prospect|S|6895,3320|48|244|Di0-2\nSootstep Venture|S|7495,2900|48|960|Di0-10\nTimberchill Expedition|S|-4001,-2421|53|643|Di0-8\nWanderrest Prospect|S|-5955,320|55|973|Di0-2\nWanderrest Survey|S|-7647,-425|55|2043|Di0-5\nWindhollow Survey|S|-5900,-2864|56|563|Di0-5\nWinteredge Venture|S|6841,-3870|15|616|Di0-10\nWoodgap Survey|S|-1944,-2561|58|420|Di0-5\nArchrest Cartograph|S|-1322,-4178|0|582|Di5-10\nGiantkeep Cartograph|S|398,-383|13|1570|Di5-10\nLittlecamp Cartograph|S|-7091,805|27|1800|Di5-10\nRuincamp Cartograph|S|5740,1126|39|1708|Di5-10\nBattlefrost Yard|S|-4751,-4396|1|833|Vi0-2\nBreakwood Yard|S|1897,-2098|2|1159|Vi0-2\nDrypocket Pit|S|3739,2815|5|741|Vi0-8\nFarmhold Valley|S|-2595,1383|8|1028|Vi0-10\nFernstead Trail|S|-1377,-2378|10|782|Vi0-5\nFrostgate Yard|S|-7469,-4434|11|581|Vi0-2\nGilshore Trail|S|-4467,4452|14|2120|Vi0-5\nGrainrock Trail|S|-3921,396|16|526|Vi0-5\nHighroot Trail|S|-4647,2408|18|2159|Vi0-5\nIcevein Yard|S|-6968,-1287|23|1241|Vi0-2\nIronice Yard|S|-690,-3281|24|613|Vi0-2\nPinegap Trail|S|185,-3325|32|917|Vi0-5\nReefrun Valley|S|3781,-1014|35|769|Vi0-10\nRidgetop Trail|S|-6506,4176|37|1087|Vi0-5\nRuincamp Pit|S|7293,1981|39|551|Vi0-8\nRuincamp Trail|S|5351,1249|39|2141|Vi0-5\nSandport Valley|S|337,3449|40|933|Vi0-10\nSandscale Valley|S|2141,1938|41|331|Vi0-10\nSeasonfort Trail|S|5911,-2672|42|482|Vi0-5\nShortha Valley|S|-2554,1947|8|1238|Vi0-10\nSootstep Trail|S|5731,2901|48|2031|Vi0-5\nTimberchill Yard|S|-3895,-2639|53|412|Vi0-2\nWanderrest Trail|S|-7285,-118|55|811|Vi0-5\nWinteredge Trail|S|7225,-2919|57|688|Vi0-5\nWoodwater Trail|S|-1027,-1365|59|947|Vi0-5\nRidgeside Summit|S|-5277,-2211|47|2109|Vi5-10\nRidgetop Summit|S|-5846,3656|37|2105|Vi5-10\nGiantkeep Pinnacle|S|-47,-677|13|1538|Vi8-10\nAncient Orbiter|C|4148,2937|5|1154|\nAncient Demon|C|5610,2570|48|2660|\nAncient Gorgon|C|924,127|13|2087|\nAncient Lich|C|6647,-4041|15|756|\nAncient Lizardman|C|-4198,2070|18|3725|\nAncient Vampire|C|8058,-2454|43|257|\nDire Treant|C|3810,-2906|33|1365|\nDire Ghost|C|7097,1447|39|222|\nDire Gnoll|C|-2732,-4013|20|415|\nDire Goblin|C|-7776,-149|55|1702|\nDire Golem|C|-4701,-3876|1|913|\nDire Imp|C|2785,1384|6|666|\nDire Lich|C|6690,-3936|15|681|\nDire Mushroom|C|7048,78|54|908|\nDire Orc|C|4989,4299|48|2999|\nDire Plant|C|4952,-1701|17|508|\nDire Rat|C|3437,-1184|35|588|\nDire Skeleton|C|-4922,-201|36|1084|\nDire Zombie|C|3363,-3751|4|632|\nFeeble Acid Slime|C|-2490,1631|8|1404|\nFeeble Boom Slime|C|4636,469|6|1848|\nFeeble Ember Slime|C|5188,3796|48|2523|\nFeeble Treant|C|3646,-2754|33|1135|\nFeeble Flame Slime|C|6762,2997|48|921|\nFeeble Frost Slime|C|-5091,155|36|1372|\nFeeble Goblin|C|-7694,14|55|1144|\nFeeble Golem|C|-4431,-3676|1|846|\nFeeble Imp|C|2649,1273|6|692|\nFeeble Mushroom|C|6994,491|39|1010|\nFeeble Plant|C|5183,-1749|17|754|\nFeeble Rage Slime|C|-226,-244|13|1053|\nChaos Furious Slime|C|-211,-301|13|1099|\nFeeble Rat|C|3688,-1198|35|810|\nFeeble Skeleton|C|-4886,-95|36|1066|\nFeeble Spark Slime|C|6682,2256|39|1331|\nFeeble Spike Slime|C|5326,-1900|17|958|\nFeeble Zombie|C|4014,-3665|4|160|\nFell Orbiter|C|4309,2885|5|1342|\nFell Ghost|C|6979,1277|39|372|\nFell Gnoll|C|-2831,-4077|20|535|\nChaos Gnoll|C|-2877,-4016|20|557|\nFell Gorgon|C|715,19|13|1836|\nFell Greater Demon|C|5742,2655|48|2651|\nFell Imp|C|2626,1567|6|954|\nChaos Imp|C|2717,1540|6|845|\nFell Lesser Demon|C|5529,2694|48|2446|\nFell Lizardman|C|-4144,1762|18|3426|\nFell Orc|C|5072,4140|48|2920|\nChaos Orc|C|5143,4185|48|2931|\nFell Vampire|C|8103,-2374|43|284|\nSavage Orbiter|C|4239,2806|5|1397|\nSavage Treant|C|3836,-3072|33|1556|\nChaos Treant|C|3775,-3000|33|1461|\nSavage Ghost|C|6968,1402|39|351|\nSavage Gnoll|C|-2763,-4088|20|498|\nSavage Goblin|C|-7586,-107|55|2222|\nChaos Goblin|C|-7529,-226|55|2165|\nSavage Golem|C|-4456,-3974|1|637|\nChaos Golem|C|-4289,-3931|1|507|\nSavage Gorgon|C|765,135|13|1937|\nSavage Lich|C|6754,-3982|15|662|\nSavage Lizardman|C|-4276,1740|18|3293|\nSavage Mushroom|C|6942,-195|54|627|\nChaos Mushroom|C|7089,-170|54|650|\nSavage Orc|C|5231,4095|48|2968|\nSavage Plant|C|5140,-1582|17|607|\nChaos Plant|C|5046,-1503|17|496|\nSavage Rat|C|3607,-1027|35|629|\nChaos Rat|C|3553,-1283|35|746|\nSavage Skeleton|C|-5077,-238|36|1249|\nChaos Skeleton|C|-5195,-261|36|1376|\nSavage Vampire|C|7979,-2400|43|188|\nSavage Zombie|C|3808,-4135|21|638|\nChaos Zombie|C|3958,-3973|4|165|\nFeeble Dungeon|R|3228,2028||0|\nDire Dungeon|R|-5437,-4351||0|\nSavage Dungeon|R|-4509,1882||0|\nFell Dungeon|R|5068,2706||0|\nAncient Dungeon|R|6402,-3976||0|\nChaos Dungeon|R|84,350||0|\nFortress|R|-6930,-1800||0|\nFortress Fishing|G|-6980,-2050||0|Fi0-10\nFortress Cooking|G|-6880,-2050||0|Co0-10\nFortress Mining|G|-6708,-1925||0|Mi0-10\nFortress Smithing|G|-6677,-1830||0|Sm0-10\nFortress Foraging|G|-6743,-1627||0|Fo0-10\nFortress Crafting|G|-6824,-1568||0|Cr0-10\nFortress Farming|G|-7036,-1568||0|Fa0-8\nFortress Brewing|G|-7117,-1627||0|Br0-8\nFortress Invoking|G|-7183,-1830||0|In0-10\nFortress Imbuing|G|-7152,-1925||0|Im0-10\n";


// ===== questdata.js =====
// Scapewatch quests (rebuilt from the game's quests.json, 2026-11-30)
var SW_QUESTS = [["longha_trade_route","The Longha Trade Route",{"discover":1,"barter":1},null,["V Longha Bank","V Longha Market","V Longha Bank"],{"discover":1650,"barter":1650,"alms":1200},20,[]],["ruincamp_first_dig","The First Dig",{"forage":25,"discover":25},null,["V Ruincamp Bank","V Ruincamp Wilds","V Ruincamp Pit","V Ruincamp Bank"],{"forage":3200,"alms":3200},20,[]],["veilbridge_threshold","The Veil Threshold",{"invoke":50,"discover":55,"slay":52},"ruincamp_first_dig",["V Ruincamp Bank","V Ruincamp Cartograph","V Veilbridge Rift","K savage_mushroom","V Ruincamp Bank"],{"invoke":30500,"discover":33500,"alms":33500},20,[]],["ancient_stone_empress_seal","The Stone Empress Seal",{"invoke":70,"discover":80,"slay":96},"veilbridge_threshold",["V Ruincamp Bank","V Ruincamp Cartograph","V Veilbridge Rift","V Ancient Orbiter","V Ancient Gorgon","K ancient_gorgon","V Veilbridge Rift","V Ancient Gorgon","V Ruincamp Cartograph","V Ruincamp Bank"],{"invoke":290000,"discover":320000,"alms":320000},20,[]],["ancient_evil_unbound","Ancient Evil Unbound",{"slay":99,"invoke":80,"imbue":50,"discover":99},"ancient_stone_empress_seal",["V Ruincamp Bank","V Ruincamp Cartograph","V Veilbridge Rift","V Glowrock Font","V Ancient Lizardman","K ancient_lizardman","V Ancient Demon","K ancient_demon","V Ancient Vampire","V Veilbridge Rift","V Ancient Lich","K ancient_lich","V Glowrock Font","V Ruincamp Cartograph","V Veilbridge Rift","V Veilbridge Bank"],{"invoke":205000,"discover":225000,"alms":225000},20,[]],["drypocket_rift_split","Drypocket Rift Split",{"invoke":35,"imbue":30,"slay":44},null,["V Drypocket Bank","V Drypocket Crystal","K dire_imp","V Drypocket Font"],{"invoke":8000,"imbue":9200,"alms":9200},20,[]],["glowrock_summoner_circle","Glowrock Summoner Circle",{"invoke":65,"imbue":50,"slay":70},"drypocket_rift_split",["V Glowrock Bank","V Glowrock Court","V Veilbridge Rift","K dire_imp","K fell_lesser_demon","V Glowrock Font"],{"invoke":53000,"imbue":61000,"alms":61000},20,[]],["ancient_demon_pact_broken","The Ancient Pact Broken",{"invoke":90,"imbue":50,"discover":80,"slay":94},"glowrock_summoner_circle",["V Drypocket Font","V Sootstep Campfire","V Sootstep Bank","V Sootstep Sigil","V Sootstep Crystal","K fell_lesser_demon","V Sootstep Venture","V Sootstep Campfire","K fell_greater_demon","V Sootstep Sigil","V Sootstep Workbench","K ancient_demon","V Drypocket Font"],{"invoke":245000,"imbue":280000,"alms":280000},20,[]],["frostgate_first_thaw","Frostgate First Thaw",{"discover":15},null,["V Frostgate Bank","V Frostgate Survey","V Frostgate Bank"],{"discover":1200,"alms":1200},20,[]],["icecap_pack_hunt","Icecap Pack Hunt",{"craft":1,"slay":46,"discover":35},"frostgate_first_thaw",["V Icecap Bank","V Icecap Workbench","K dire_gnoll","V Icecap Bank"],{"craft":28500,"alms":28500},20,[]],["farnorth_glacier_run","Farnorth Glacier Run",{"discover":60,"imbue":1,"cook":1},"icecap_pack_hunt",["V Icecap Bank","V Farnorth Bank","V Farnorth Font","V Timberchill Expedition","V Farnorth Spit","V Farnorth Bank"],{"discover":51500,"cook":82000,"alms":82000},20,[]],["timberchill_polar_summit","The Polar Summit",{"discover":85,"forage":1,"vigor":1,"imbue":1,"slay":72},"farnorth_glacier_run",["V Farnorth Bank","V Timberchill Bank","V Timberchill Yard","V Timberchill Patch","V Timberchill Expedition","K savage_gnoll","V Farnorth Bank","V Farnorth Font","V Timberchill Expedition","K fell_gnoll","V Timberchill Yard","V Timberchill Bank"],{"discover":86500,"forage":96000,"vigor":137000,"alms":137000},20,[]],["wanderrest_goblin_camp","The Wanderrest Camp",{"slay":20},null,["V Wanderrest Bank","V Wanderrest Trail","K feeble_goblin"],{"vigor":4200,"alms":4200},20,[]],["sootstep_orc_raid","The Sootstep Raid",{"slay":45},"wanderrest_goblin_camp",["V Sootstep Bank","V Sootstep Trail","V Sootstep Grove","K dire_orc","V Sootstep Bank"],{"vigor":31500,"forage":22000,"alms":31500},20,[]],["warlord_of_the_wastes","Warlord of the Wastes",{"slay":75,"forage":50,"mine":50},"sootstep_orc_raid",["V Wanderrest Bank","V Wanderrest Den","K savage_goblin","V Sootstep Bank","V Sootstep Crater","K fell_orc","V Wanderrest Bank"],{"forage":130000,"mine":185000,"alms":185000},20,[]],["cropshore_missing_skiff","The Missing Skiff",{"fish":20},null,["V Cropshore Bank","V Cropshore Seaside","V Cropshore Bank"],{"fish":3600,"alms":3600},20,[]],["shadeshore_deep_run","Shadeshore Deep Run",{"fish":60,"cook":1,"forage":50},"cropshore_missing_skiff",["V Shadeshore Bank","V Shadeshore Coast","V Shadeshore Spit","V Shadeshore Den","V Shadeshore Bank"],{"fish":123000,"cook":123000,"alms":123000},20,[]],["woodwater_tidal_chase","Woodwater Tidal Chase",{"fish":75,"cook":1,"forage":50},"shadeshore_deep_run",["V Woodwater Bank","V Woodwater Seaside","V Woodwater Trail","V Shadeshore Coast","V Shadeshore Spit","V Shadeshore Den","V Woodwater Seaside","V Woodwater Bank"],{"fish":139000,"cook":139000,"alms":139000},20,[]],["winteredge_world_fish","The World Fish",{"fish":90,"cook":80,"vigor":1,"discover":1},"woodwater_tidal_chase",["V Winteredge Bank","V Winteredge Trail","V Winteredge Coast","V Winteredge Venture","V Winteredge Coast","V Winteredge Campfire","V Winteredge Coast","V Winteredge Bank","V Winteredge Kitchen","V Woodwater Bank","V Shadeshore Bank","V Cropshore Bank","V Winteredge Bank"],{"fish":435000,"cook":435000,"alms":435000},20,[]],["tidefield_blighted_orchard","The Blighted Orchard",{"farm":50,"cook":1},null,["V Tidefield Orchard","V Tidefield Vineyard","V Tidefield Spit","V Tidefield Orchard"],{"farm":44500,"cook":44500,"alms":44500},20,[]],["pinegap_herbal_archive","The Pinegap Archive",{"farm":60},"tidefield_blighted_orchard",["V Pinegap Bank","V Pinegap Workbench","V Pinegap Plot","V Pinegap Hearth","V Pinegap Workbench","V Pinegap Bank"],{"farm":51000,"cook":51000,"alms":51000},20,[]],["sandscale_lakeside_elixir","The Lakeside Elixir",{"farm":85,"brew":30,"slay":60},"pinegap_herbal_archive",["V Sandscale Bank","V Sandscale Wilds","V Sandscale Lake","K savage_plant","V Sandscale Cauldron","V Sandscale Bank","V Lastlight Bank","V Lastlight Cauldron","V Lastlight Arc","V Lastlight Cauldron","V Tidefield Orchard"],{"farm":225000,"brew":225000,"alms":225000},20,[]],["gilshore_strange_seam","The Strange Seam",{"mine":25,"smith":20},null,["V Gilshore Quarry","V Gilshore Survey","V Gilshore Anvil","V Gilshore Quarry"],{"mine":7300,"smith":7300,"alms":7300},20,[]],["riverwatch_forgotten_foundry","The Forgotten Foundry",{"smith":50,"discover":20,"mine":55},"gilshore_strange_seam",["V Riverwatch Market","V Riverwatch Prospect","V Riverwatch Meadow","V Riverwatch Foundry","V Riverwatch Market"],{"smith":63000,"discover":39500,"alms":63000},20,[]],["ironice_master_blueprint","The Master's Blueprint",{"mine":80,"smith":50,"slay":80},"riverwatch_forgotten_foundry",["V Ironice Bank","V Ironice Quarry","V Ironice Yard","V Ironice Smithy","V Ironice Kitchen","V Ironice Quarry","K fell_ghost","K fell_lizardman","V Ironice Smithy","V Ironice Bank"],{"mine":158000,"smith":158000,"alms":158000},20,[]],["starfallen_vein_strike","The Starfallen Vein",{"mine":95,"smith":95,"slay":92},"ironice_master_blueprint",["V Snowthorn Bank","V Snowthorn Shaft","V Snowthorn Vein","V Grimstone Bank","V Grimstone Ledge","V Grimstone Arc","K ancient_beholder","V Grimstone Ledge","V Grimstone Bank","V Riverwatch Foundry","V Riverwatch Field","V Riverwatch Foundry","V Riverwatch Market","V Gilshore Quarry"],{"mine":365000,"smith":365000,"alms":365000},20,[]],["longha_syndicate_smugglers","Longha Alley Smugglers",{"plunder":10},null,["V Longha Bank","V Longha Alley","V Longha Market","V Longha Racket","V Longha Bank"],{"plunder":3900,"barter":3900,"alms":3900},20,[]],["shortha_syndicate_runners","Shortha Runners",{"plunder":40,"slay":39},"longha_syndicate_smugglers",["V Longha Bank","V Shortha Southbank","V Shortha Alley","V Shortha Sting","K dire_orc","V Shortha Hideout","V Shortha Southbank"],{"plunder":30500,"alms":30500},20,[]],["redhelm_syndicate_lieutenant","The Redhelm Lieutenant",{"plunder":70,"craft":70,"brew":60,"slay":76},"shortha_syndicate_runners",["V Redhelm Bank","V Redhelm Workshop","V Redhelm Apothecary","V Redhelm Hideout","K fell_imp","V Redhelm Workshop","K fell_orc","V Longha Bank"],{"plunder":112000,"craft":112000,"alms":112000},20,[]],["syndicate_kingpin","The Kingpin",{"plunder":90,"craft":70,"slay":98},"redhelm_syndicate_lieutenant",["V Longha Bank","V Longha Underground","K fell_orc","V Longha Bank","V Shortha Southbank","V Shortha Underground","K fell_greater_demon","V Shortha Northbank","V Redhelm Bank","V Redhelm Hideout","V Redhelm Workshop","K ancient_vampire","V Longha Syndicate","V Longha Bank"],{"plunder":430000,"craft":430000,"alms":430000},20,[]],["caravan_defense","Caravan Defense",{"farm":1,"slay":32,"barter":25},"longha_trade_route",["V Cropshore Bank","V Cropshore Field","K dire_goblin","V Longha Bank"],{"barter":15000,"alms":15000},20,[]],["merchant_prince_pact","The Merchant Prince's Pact",{"barter":55,"discover":1,"plunder":1},"caravan_defense",["V Sandport Bank","V Sandport Shops","V Sandport Expedition","V Sandport Underground","V Sandport Shops"],{"barter":49500,"discover":31000,"alms":49500},20,[]],["world_market_charter","The World Market Charter",{"barter":80,"plunder":80,"slay":76},"merchant_prince_pact",["V Longha Market","V Sandport Shops","V Shortha Market","V Redhelm Stalls","V Redhelm Bank","K fell_orc","V Longha Syndicate","K fell_imp","V Longha Court","V Longha Market"],{"barter":137000,"plunder":137000,"alms":137000},20,[]],["ridgemill_skeleton_rising","The Ridgemill Rising",{"slay":40},null,["V Ridgemill Bank","V Ridgemill Grove","K dire_skeleton","V Ridgemill Bank"],{"forage":13000,"alms":13000},20,[]],["glowrock_savage_lich_pursuit","The Glowrock Lich",{"slay":70},"ridgemill_skeleton_rising",["V Glowrock Bank","V Glowrock Court","V Glowrock Bakery","K dire_lich","V Glowrock Font","K savage_lich"],{"imbue":130000,"alms":130000},20,[]],["winteredge_fell_vampire_lord","The Winteredge Lord",{"slay":89},"glowrock_savage_lich_pursuit",["V Winteredge Bank","V Winteredge Kitchen","V Winteredge Plot","V Winteredge Venture","V Winteredge Trail","V Winteredge Bank","K savage_vampire","V Winteredge Campfire","V Winteredge Trail","V Winteredge Venture","K fell_vampire"],{"discover":110000,"bard":171000,"alms":171000},20,[]],["highroot_lost_verse","The Lost Verse",{"bard":25},null,["V Highroot Bank","V Highroot Expedition","V Highroot Court","V Highroot Bank"],{"bard":6100,"discover":3800,"alms":6100},20,[]],["peakwatch_summit_anthem","Summit and Storm",{"bard":55},"highroot_lost_verse",["V Peakwatch Bank","V Peakwatch Tavern","V Icecap Bank","V Icecap Campfire","V Icecap Bank"],{"bard":43500,"alms":43500},20,[]],["shiverhaven_grand_performance","The Grand Performance",{"bard":85,"slay":78,"brew":60,"cook":60},"peakwatch_summit_anthem",["V Shiverhaven Bank","V Shiverhaven Apothecary","V Shiverhaven Bakery","V Shiverhaven Amphitheatre","V Shiverhaven Anvil","V Shiverhaven Amphitheatre","V Shiverhaven Alley","V Shiverhaven Bank","V Shiverhaven Amphitheatre","K fell_ghost","V Shiverhaven Bank"],{"bard":305000,"alms":305000},20,[]],["pinewrap_grove_quiet","The Grove's Gone Quiet",{"forage":30},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"forage":10000,"craft":14500,"alms":14500},20,[]],["highroot_canopy_song","The Canopy Song",{"forage":50,"bard":50},"pinewrap_grove_quiet",["V Highroot Bank","V Highroot Grove","V Highroot Court","V Highroot Grove","V Highroot Bank"],{"forage":30500,"bard":43500,"alms":43500},20,[]],["stillbark_root_council","The Root Council",{"forage":70,"craft":70},"highroot_canopy_song",["V Stillbark Bank","V Stillbark Obelisk","V Breakwood Grove","V Pinewrap Workshop","V Stillbark Orchard","V Stillbark Bank"],{"forage":57500,"craft":82000,"alms":82000},20,[]],["worldtree_heart","The Worldtree Heart",{"forage":95,"farm":90,"craft":80,"slay":90},"stillbark_root_council",["V Stillbark Bank","V Stillbark Orchard","V Stillbark Obelisk","V Stillbark Bank","V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank","V Highroot Bank","V Highroot Grove","V Highroot Court","K ancient_lizardman","V Highroot Grove","V Highroot Bank","V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Bank","V Stillbark Bank","V Stillbark Orchard","V Stillbark Obelisk","V Stillbark Bank"],{"forage":250000,"farm":355000,"craft":355000,"alms":355000},20,[]],["cropshore_lost_net","The Lost Net",{"fish":1},null,["V Cropshore Bank","V Cropshore Seaside"],{"fish":650,"alms":650},20,[]],["kindleholm_burnt_supper","Burnt Supper",{"cook":1},null,["V Kindleholm Inn","V Kindleholm Hearth","V Kindleholm Inn"],{"cook":1100,"alms":1100},20,[]],["gilshore_quarry_samples","Quarry Samples",{"mine":1},null,["V Gilshore Bank","V Gilshore Quarry","V Gilshore Bank"],{"mine":800,"alms":800},20,[]],["grainrock_apprentice_gone","Apprentice Gone",{"smith":1},null,["V Grainrock Bank","V Grainrock Anvil","V Grainrock Bank"],{"smith":1200,"alms":1200},20,[]],["pebblehill_herb_run","Herb Run",{"forage":1},null,["V Pebblehill Bank","V Pebblehill Thicket"],{"forage":300,"alms":300},20,[]],["sandport_studio_order","Studio Order",{"craft":1},null,["V Sandport Bank","V Sandport Studio","V Sandport Bank"],{"craft":1300,"alms":1300},20,[]],["hillfarm_broken_gate","The Broken Gate",{"farm":1},null,["V Hillfarm Bank","V Hillfarm Garden"],{"farm":575,"alms":575},20,[]],["reefrun_lifted_purse","The Lifted Purse",{"plunder":1},null,["V Reefrun Bank","V Reefrun Alley"],{"plunder":775,"alms":775},20,[]],["reefrun_stall_haggle","Stall Haggle",{"barter":1},null,["V Reefrun Bank","V Reefrun Stalls"],{"barter":600,"alms":600},20,[]],["wanderrest_lost_map","The Lost Map",{"discover":1},null,["V Wanderrest Bank","V Wanderrest Survey"],{"discover":400,"alms":400},20,[]],["farmhold_long_haul","The Long Haul",{"vigor":1},null,["V Farmhold Bank","V Farmhold Valley"],{"vigor":650,"alms":650},20,[]],["cropshore_skiff_charts","Cropshore Skiff Charts",{"fish":25},null,["V Cropshore Bank","V Cropshore Seaside","V Cropshore Field","V Cropshore Bank"],{"fish":6600,"alms":6600},20,[]],["sandscale_spit_burnt_supper","Sandscale Burnt Supper",{"cook":20},null,["V Sandscale Bank","V Sandscale Pool","V Sandscale Spit","V Sandscale Bank"],{"cook":9100,"alms":9100},20,[]],["snowthorn_vein_caved_shaft","Snowthorn Caved Shaft",{"mine":30},null,["V Snowthorn Bank","V Snowthorn Vein","V Snowthorn Shaft","V Snowthorn Bank"],{"mine":10500,"alms":10500},20,[]],["duneridge_smithy_split_anvil","Duneridge Split Anvil",{"smith":30},null,["V Duneridge Bank","V Duneridge Vein","V Duneridge Smithy","V Duneridge Bank"],{"smith":14000,"alms":14000},20,[]],["pinewrap_wilds_pelt_quota","Pinewrap Pelt Quota",{"forage":30},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"forage":8400,"alms":8400},20,[]],["duneridge_studio_silk_run","Duneridge Silk Run",{"craft":20},null,["V Duneridge Bank","V Duneridge Patch","V Duneridge Studio","V Duneridge Bank"],{"craft":8000,"alms":8000},20,[]],["drypocket_crystal_drained","Drypocket Drained Crystal",{"invoke":30},null,["V Drypocket Bank","V Drypocket Crystal","V Drypocket Font","V Drypocket Bank"],{"invoke":5300,"alms":5300},20,[]],["sandscale_conduit_overcharge","Sandscale Conduit Overcharge",{"imbue":25},null,["V Sandscale Bank","V Sandscale Conduit","V Drypocket Font","V Drypocket Bank"],{"imbue":3600,"alms":3600},20,[]],["tidefield_vineyard_rot","Tidefield Vineyard Rot",{"farm":50},null,["V Tidefield Bank","V Tidefield Orchard","V Tidefield Vineyard","V Tidefield Bank"],{"farm":56000,"alms":56000},20,[]],["farmhold_brewery_sour_batch","Farmhold Sour Batch",{"brew":25},null,["V Farmhold Bank","V Farmhold Plot","V Farmhold Brewery","V Farmhold Bank"],{"brew":5100,"alms":5100},20,[]],["kindleholm_hideout_lifted_coat","Kindleholm Lifted Coat",{"plunder":25},null,["V Kindleholm Bank","V Kindleholm Inn","V Kindleholm Hideout","V Glowrock Bank"],{"plunder":6800,"alms":6800},20,[]],["reefrun_stalls_short_change","Reefrun Short Change",{"barter":20},null,["V Reefrun Bank","V Reefrun Stalls","V Reefrun Alley","V Reefrun Bank"],{"barter":4000,"alms":4000},20,["traders_charm"]],["stillport_theatre_lost_verse","Stillport Lost Verse",{"bard":20},null,["V Stillport Bank","V Stillport Hearth","V Stillport Theatre","V Stillport Bank"],{"bard":4900,"alms":4900},20,[]],["pebblehill_survey_drift_marker","Pebblehill Drift Marker",{"discover":25},null,["V Pebblehill Bank","V Pebblehill Survey","V Pebblehill Thicket","V Pebblehill Bank"],{"discover":3300,"alms":3300},20,["surveyors_mark"]],["pinegap_trail_lost_runner","Pinegap Lost Runner",{"vigor":30},null,["V Pinegap Bank","V Pinegap Trail","V Pinegap Plot","V Pinegap Bank"],{"vigor":8700,"alms":8700},20,[]],["frostgate_kitchen_skeleton_pantry","Frostgate Pantry Bones",{"slay":26},null,["V Frostgate Bank","V Frostgate Kitchen","K feeble_skeleton","V Frostgate Bank"],{"cook":6100,"alms":6100},20,[]],["wanderrest_lake_dire_rat","Wanderrest Lake Rat",{"slay":31},null,["V Wanderrest Bank","V Wanderrest Lake","K dire_rat","V Wanderrest Bank"],{"fish":17000,"alms":17000},20,[]],["ridgemill_grove_dire_skeleton","Ridgemill Grove Bones",{"slay":36},null,["V Ridgemill Bank","V Ridgemill Grove","K dire_skeleton","V Ridgemill Bank"],{"forage":5900,"alms":5900},20,[]],["sandscale_lake_run","Sandscale Lake Run",{"fish":40},null,["V Sandscale Bank","V Sandscale Lake","V Sandscale Spit","V Sandscale Bank"],{"fish":26000,"alms":26000},20,[]],["glowrock_bakery_rush","Glowrock Bakery Rush",{"cook":42},null,["V Glowrock Bank","V Glowrock Bakery","V Glowrock Court","V Glowrock Bakery","V Glowrock Bank"],{"cook":23500,"alms":23500},20,[]],["ironice_smithy_order","Ironice Smithy Order",{"smith":40,"mine":20},null,["V Ironice Bank","V Ironice Quarry","V Ironice Smithy","V Ironice Bank"],{"smith":34000,"mine":34000,"alms":34000},20,[]],["snowthorn_deep_shaft","Snowthorn Deep Shaft",{"mine":44},null,["V Snowthorn Bank","V Snowthorn Vein","V Snowthorn Shaft","V Snowthorn Spit","V Snowthorn Bank"],{"mine":20500,"alms":20500},20,[]],["pinewrap_wilds_walker","Pinewrap Wilds Walker",{"forage":42},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"forage":16500,"alms":16500},20,[]],["duneridge_studio_commission","Duneridge Studio Commission",{"craft":45},null,["V Duneridge Bank","V Duneridge Patch","V Duneridge Studio","V Duneridge Smithy","V Duneridge Bank"],{"craft":18000,"alms":18000},20,[]],["lastlight_obelisk_charge","Lastlight Obelisk Charge",{"invoke":40},null,["V Lastlight Bank","V Lastlight Obelisk","V Lastlight Arc","V Lastlight Bank"],{"invoke":11000,"alms":11000},20,[]],["veilbridge_arc_repair","Veilbridge Arc Repair",{"imbue":40},null,["V Veilbridge Bank","V Veilbridge Font","V Veilbridge Arc","V Veilbridge Bank"],{"imbue":17000,"alms":17000},20,[]],["ridgemill_battle_root_order","Ridgemill Battle Root Order",{"farm":40},null,["V Ridgemill Bank","V Ridgemill Garden","V Ridgemill Grove","V Ridgemill Spit","V Ridgemill Bank"],{"farm":38000,"alms":38000},20,[]],["battlefrost_brewery_warmer","Battlefrost Brewery Warmer",{"brew":40},null,["V Battlefrost Bank","V Battlefrost Brewery","V Battlefrost Hearth","V Battlefrost Bank"],{"brew":30000,"alms":30000},20,[]],["icelock_hideout_clearance","Icelock Hideout Clearance",{"plunder":40},null,["V Icelock Bank","V Icelock Survey","V Icelock Hideout","V Icelock Cauldron","V Icelock Bank"],{"plunder":37500,"alms":37500},20,[]],["riverwatch_market_audit","Riverwatch Market Audit",{"barter":40},null,["V Riverwatch Bank","V Riverwatch Market","V Riverwatch Meadow","V Riverwatch Bank"],{"barter":33000,"alms":33000},20,["barters_penny"]],["dustclaw_inn_residency","Dustclaw Inn Residency",{"bard":43},null,["V Dustclaw Bank","V Dustclaw Inn","V Dustclaw Stalls","V Dustclaw Apothecary","V Dustclaw Bank"],{"bard":28000,"alms":28000},20,[]],["drypocket_survey_drift","Drypocket Survey Drift",{"discover":40},null,["V Drypocket Bank","V Drypocket Survey","V Drypocket Wilds","V Drypocket Bank"],{"discover":20500,"alms":20500},20,[]],["sootstep_trail_runner","Sootstep Trail Runner",{"vigor":41},null,["V Sootstep Bank","V Sootstep Trail","V Sootstep Grove","V Sootstep Spit","V Sootstep Bank"],{"vigor":23500,"alms":23500},20,[]],["icecap_gnoll_thinning","Icecap Gnoll Thinning",{"slay":46},null,["V Icecap Bank","V Icecap Campfire","K dire_gnoll","V Icecap Bank"],{"alms":35500},20,[]],["glowrock_lich_warding","Glowrock Lich Warding",{"slay":48,"imbue":40},null,["V Glowrock Bank","V Glowrock Font","V Glowrock Court","K dire_lich","V Glowrock Bank"],{"imbue":15000,"alms":15000},20,[]],["sandscale_lake_master_run","Sandscale Lake Master Run",{"fish":50,"cook":20},null,["V Sandscale Bank","V Sandscale Sea","V Sandscale Lake","V Sandscale Spit","V Sandscale Bank"],{"fish":42500,"cook":42500,"alms":42500},20,[]],["lastlight_banquet","The Lastlight Banquet",{"cook":52},null,["V Lastlight Bank","V Lastlight Mine","V Lastlight Bakery","V Lastlight Cauldron","V Lastlight Bank"],{"cook":37000,"alms":37000},20,[]],["snowthorn_starfallen_seam","Snowthorn Lower Seam",{"mine":54,"smith":50},null,["V Snowthorn Bank","V Snowthorn Shaft","V Snowthorn Vein","V Ironice Smithy","V Snowthorn Bank"],{"mine":43500,"smith":43500,"alms":43500},20,[]],["dustclaw_foundry_order","Dustclaw Foundry Order",{"smith":56,"mine":50},null,["V Dustclaw Bank","V Dustclaw Mine","V Dustclaw Foundry","V Dustclaw Workshop","V Dustclaw Bank"],{"smith":65000,"mine":65000,"alms":65000},20,[]],["pinewrap_wilds_cull","Pinewrap Wilds Cull",{"forage":50,"craft":50},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Wilds","V Pinewrap Bank"],{"forage":22000,"craft":31500,"alms":31500},20,[]],["pinewrap_workshop_order","Pinewrap Workshop Order",{"craft":53,"forage":50},null,["V Pinewrap Bank","V Pinewrap Workshop","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"craft":32000,"forage":22500,"alms":32000},20,[]],["veilbridge_rift_survey","Veilbridge Rift Survey",{"invoke":51},null,["V Veilbridge Bank","V Veilbridge Fragment","V Veilbridge Rift","V Veilbridge Conduit","V Veilbridge Bank"],{"invoke":18500,"alms":18500},20,[]],["veilbridge_arc_tuning","Veilbridge Arc Tuning",{"imbue":55},null,["V Veilbridge Bank","V Veilbridge Font","V Veilbridge Conduit","V Veilbridge Arc","V Veilbridge Bank"],{"imbue":31500,"alms":31500},20,[]],["stillbark_orchard_frost","The Stillbark Orchard Frost",{"farm":50},null,["V Stillbark Bank","V Stillbark Orchard","V Stillbark Sea","V Stillbark Orchard","V Stillbark Bank"],{"farm":73000,"alms":73000},20,[]],["dustclaw_apothecary_stock","Dustclaw Apothecary Stock",{"brew":58},null,["V Dustclaw Bank","V Dustclaw Pool","V Dustclaw Apothecary","V Dustclaw Stalls","V Dustclaw Bank"],{"brew":81000,"alms":81000},20,[]],["sandport_sting_setup","Sandport Sting Setup",{"plunder":52},null,["V Sandport Bank","V Sandport Underground","V Sandport Inlet","V Sandport Studio","V Sandport Bank"],{"plunder":67000,"alms":67000},20,[]],["riverwatch_market_inventory","Riverwatch Market Inventory",{"barter":51},null,["V Riverwatch Bank","V Riverwatch Market","V Riverwatch Prospect","V Riverwatch Foundry","V Riverwatch Bank"],{"barter":59000,"alms":59000},20,[]],["glowrock_court_recital","Glowrock Court Recital",{"bard":53},null,["V Glowrock Bank","V Glowrock Court","V Glowrock Bakery","V Glowrock Court","V Glowrock Bank"],{"bard":31500,"alms":31500},20,[]],["highroot_expedition_brief","The Highroot Expedition",{"discover":55},null,["V Highroot Bank","V Highroot Trail","V Highroot Expedition","V Highroot Grove","V Highroot Bank"],{"discover":41500,"alms":41500},20,[]],["sandscale_valley_drill","Sandscale Valley Drill",{"vigor":50},null,["V Sandscale Bank","V Sandscale Valley","V Sandscale Wilds","V Sandscale Valley","V Sandscale Bank"],{"vigor":45000,"alms":45000},20,[]],["icelock_zombie_thaw","The Icelock Thaw",{"slay":51},null,["V Icelock Bank","V Icelock Hideout","V Icelock Survey","K savage_zombie","V Icelock Bank"],{"plunder":67000,"alms":67000},20,[]],["veilbridge_mushroom_clearance","Veilbridge Mushroom Clearance",{"slay":52,"fish":50},null,["V Veilbridge Bank","V Veilbridge Shore","K savage_mushroom","V Veilbridge Fragment","V Veilbridge Bank"],{"fish":39000,"alms":39000},20,[]],["battlefrost_golem_breach","The Battlefrost Golem Breach",{"slay":58},null,["V Battlefrost Bank","V Battlefrost Yard","K savage_golem","V Battlefrost Smithy","V Battlefrost Bank"],{"smith":43000,"alms":43000},20,[]],["stillbark_deep_haul","Stillbark Deep Haul",{"fish":60},null,["V Stillbark Bank","V Stillbark Sea","V Stillbark Anvil","V Stillbark Obelisk","V Stillbark Bank"],{"fish":120000,"alms":120000},20,[]],["snowthorn_obsidian_shaft","Snowthorn Mithril Shaft",{"mine":62},null,["V Snowthorn Bank","V Snowthorn Vein","V Snowthorn Shaft","V Snowthorn Spit","V Snowthorn Bank"],{"mine":53000,"alms":53000},20,[]],["pinewrap_wild_canopy","Pinewrap Wild Canopy",{"forage":60},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Wilds","V Pinewrap Bank"],{"forage":54000,"alms":54000},20,[]],["stillbark_obelisk_silence","The Stillbark Obelisk Silence",{"invoke":65},null,["V Stillbark Bank","V Stillbark Obelisk","V Stillbark Orchard","V Stillbark Sea","V Stillbark Bank"],{"invoke":55500,"alms":55500},20,[]],["stillbark_orchard_blight","Stillbark Orchard Blight",{"farm":60},null,["V Stillbark Bank","V Stillbark Orchard","V Stillbark Obelisk","V Stillbark Orchard","V Stillbark Bank"],{"farm":120000,"invoke":68500,"alms":120000},20,[]],["sandport_underground_lift","Sandport Underground Lift",{"plunder":65,"barter":50},null,["V Sandport Bank","V Sandport Underground","V Sandport Brewery","V Sandport Shops","V Sandport Bank"],{"plunder":59000,"barter":59000,"alms":59000},20,[]],["highroot_court_recital","The Highroot Court Recital",{"bard":62},null,["V Highroot Bank","V Highroot Court","V Highroot Grove","V Highroot Court","V Highroot Bank"],{"bard":68000,"alms":68000},20,[]],["timberchill_expedition_map","The Timberchill Expedition Map",{"discover":64,"forage":20},null,["V Timberchill Bank","V Timberchill Expedition","V Timberchill Patch","V Timberchill Yard","V Timberchill Bank"],{"discover":63000,"vigor":100000,"alms":100000},20,[]],["drypocket_pit_circuit","Drypocket Pit Circuit",{"vigor":60},null,["V Drypocket Bank","V Drypocket Pit","V Drypocket Workbench","V Drypocket Pit","V Drypocket Bank"],{"vigor":90000,"alms":90000},20,[]],["glowrock_feast_order","The Glowrock Feast Order",{"cook":60},null,["V Glowrock Bank","V Glowrock Bakery","V Glowrock Court","V Glowrock Font","V Glowrock Bank"],{"cook":48500,"alms":48500},20,[]],["riverwatch_foundry_pour","Riverwatch Foundry Pour",{"smith":60},null,["V Riverwatch Bank","V Riverwatch Foundry","V Riverwatch Kitchen","V Riverwatch Market","V Riverwatch Bank"],{"smith":80000,"alms":80000},20,[]],["pinewrap_workshop_run","Pinewrap Workshop Run",{"craft":60},null,["V Pinewrap Bank","V Pinewrap Workshop","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"craft":112000,"forage":78500,"alms":112000},20,[]],["veilbridge_arc_rebind","Veilbridge Arc Rebind",{"imbue":60,"invoke":60},null,["V Veilbridge Bank","V Veilbridge Rift","V Veilbridge Conduit","V Veilbridge Arc","V Veilbridge Bank"],{"imbue":63000,"invoke":55000,"alms":63000},20,[]],["battlefrost_brewery_batch","Battlefrost Brewery Batch",{"brew":60},null,["V Battlefrost Bank","V Battlefrost Brewery","V Battlefrost Hearth","V Battlefrost Yard","V Battlefrost Bank"],{"brew":63000,"cook":63000,"alms":63000},20,[]],["riverwatch_grand_audit","Riverwatch Grand Audit",{"barter":60},null,["V Riverwatch Bank","V Riverwatch Market","V Riverwatch Kitchen","V Riverwatch Market","V Riverwatch Bank"],{"barter":87000,"cook":87000,"alms":87000},20,["auditors_docket"]],["grimstone_savage_planting","Grimstone Savage Planting",{"slay":60,"mine":80},null,["V Grimstone Bank","V Grimstone Ledge","K savage_plant","V Grimstone Arc","V Grimstone Bank"],{"mine":198000,"imbue":130000,"alms":198000},20,[]],["highroot_lizard_hunt","Highroot Lizard Hunt",{"slay":63},null,["V Highroot Bank","V Highroot Trail","V Highroot Grove","K savage_lizardman","V Highroot Bank"],{"forage":74500,"alms":74500},20,[]],["drypocket_beholder_eye","The Drypocket Orbiter",{"slay":65},null,["V Drypocket Bank","V Drypocket Crystal","V Drypocket Wilds","K savage_beholder","V Drypocket Font","V Drypocket Bank"],{"invoke":68000,"alms":68000},20,[]],["stillbark_gorgon_road","The Stillbark Gorgon Road",{"slay":67},null,["V Stillbark Bank","V Stillbark Orchard","V Stillbark Obelisk","K savage_gorgon","V Stillbark Bank"],{"invoke":74500,"alms":74500},20,[]],["glowrock_savage_lich_chapel","The Glowrock Chapel Lich",{"slay":66},null,["V Glowrock Bank","V Glowrock Court","V Glowrock Font","K savage_lich","V Glowrock Bank"],{"imbue":56500,"alms":56500},20,[]],["lastlight_vampire_dusk","The Lastlight Vampire Dusk",{"slay":69,"fish":60},null,["V Lastlight Bank","V Lastlight Coast","V Lastlight Obelisk","K savage_vampire","V Lastlight Arc","V Lastlight Bank"],{"invoke":40000,"imbue":46000,"alms":46000},20,[]],["driftmast_obelisk_silence","The Driftmast Silence",{"invoke":70},null,["V Driftmast Bank","V Driftmast Obelisk","V Driftmast Bank","V Battlefrost Fragment","V Veilbridge Arc","V Driftmast Obelisk","V Driftmast Bank"],{"invoke":115000,"imbue":135000,"alms":135000},20,[]],["grimstone_ledge_obsidian","The Grimstone Ledge",{"mine":80},null,["V Grimstone Bank","V Grimstone Ledge","V Grimstone Arc","V Ironice Smithy","V Grimstone Ledge","V Snowthorn Shaft","V Grimstone Ledge","V Grimstone Bank"],{"mine":265000,"smith":265000,"alms":265000},20,[]],["timberchill_lost_expedition","The Timberchill Expedition",{"discover":70},null,["V Timberchill Bank","V Timberchill Expedition","V Farnorth Inn","V Timberchill Patch","V Timberchill Expedition","V Timberchill Bank"],{"discover":61000,"bard":97000,"alms":97000},20,[]],["veilbridge_charged_circuit","The Veilbridge Circuit",{"imbue":70,"invoke":70},null,["V Veilbridge Bank","V Veilbridge Conduit","V Veilbridge Arc","V Veilbridge Rift","V Veilbridge Fragment","V Veilbridge Font","V Veilbridge Bank"],{"imbue":105000,"invoke":93000,"alms":105000},20,[]],["stillbark_orchard_fungal_rot","The Stillbark Blight",{"farm":70},null,["V Stillbark Bank","V Stillbark Orchard","V Stillbark Sea","V Stillbark Obelisk","V Stillbark Orchard","V Pinewrap Wilds","V Stillbark Bank"],{"farm":165000,"forage":115000,"alms":165000},20,[]],["glowrock_anthem_practice","The Glowrock Anthem",{"bard":70},null,["V Glowrock Bank","V Glowrock Court","V Highroot Court","V Glowrock Court","V Glowrock Bakery","V Glowrock Bank"],{"bard":235000,"cook":235000,"alms":235000},20,[]],["ridgetop_summit_run","The Ridgetop Run",{"vigor":70},null,["V Ridgetop Bank","V Ridgetop Trail","V Ridgetop Hollows","V Ridgetop Summit","V Ridgetop Venture","V Ridgetop Bank"],{"vigor":183000,"discover":115000,"alms":183000},20,[]],["lastlight_bakery_run","The Lastlight Bake",{"cook":70},null,["V Lastlight Bank","V Lastlight Bakery","V Lastlight Obelisk","V Lastlight Bakery","V Lastlight Cauldron","V Lastlight Bank"],{"cook":185000,"brew":185000,"alms":185000},20,[]],["sandscale_wreck_haunt","The Sandscale Wreck",{"fish":70,"slay":78},null,["V Sandscale Bank","V Sandscale Sea","V Sandscale Conduit","V Sandscale Sea","K fell_ghost","V Sandscale Spit","V Sandscale Bank"],{"fish":83000,"cook":83000,"alms":83000},20,[]],["pinewrap_orc_raid","The Pinewrap Raid",{"forage":70,"slay":74},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Ridgetop Den","K fell_orc","V Ridgetop Hollows","V Ridgetop Bank"],{"forage":140000,"craft":200000,"alms":200000},20,[]],["battlefrost_demon_seal","The Battlefrost Seal",{"smith":50,"imbue":50,"slay":70},null,["V Battlefrost Bank","V Battlefrost Smithy","V Windhollow Conduit","V Battlefrost Fragment","K fell_lesser_demon","V Battlefrost Bank"],{"smith":95000,"imbue":62500,"alms":95000},20,[]],["snowthorn_gnoll_pack","The Snowthorn Pack",{"mine":50,"slay":72},null,["V Snowthorn Bank","V Snowthorn Vein","V Snowthorn Shaft","K fell_gnoll","V Snowthorn Plot","V Snowthorn Bank"],{"mine":103000,"farm":103000,"alms":103000},20,[]],["pinegap_imp_burglary","The Pinegap Burglary",{"craft":20,"slay":76},null,["V Pinegap Bank","V Pinegap Workbench","V Pinegap Alley","V Pinegap Crystal","V Pinegap Alley","K fell_imp","V Pinegap Bank"],{"craft":180000,"plunder":180000,"alms":180000},20,[]],["icelock_rift_breach","The Icelock Breach",{"discover":50,"slay":70},null,["V Icelock Bank","V Icelock Survey","V Icelock Hideout","V Icelock Cauldron","K fell_lesser_demon","V Icelock Survey"],{"discover":140000,"plunder":225000,"alms":225000},20,[]],["highroot_sting_lizard","The Highroot Sting",{"plunder":70,"slay":63},null,["V Highroot Bank","V Highroot Sting","V Highroot Trail","V Highroot Grove","K savage_lizardman","V Highroot Court","V Highroot Bank"],{"plunder":95000,"bard":95000,"alms":95000},20,[]],["grimstone_ledge_collapse","The Ledge Collapse",{"mine":80,"imbue":80},null,["V Grimstone Bank","V Grimstone Ledge","V Grimstone Arc","V Grimstone Ledge","V Grimstone Arc","V Grimstone Ledge","V Grimstone Bank"],{"mine":330000,"imbue":215000,"alms":330000},20,[]],["sandscale_ice_break_run","Ice Break Run",{"fish":80,"imbue":80},null,["V Sandscale Bank","V Sandscale Sea","V Sandscale Conduit","V Sandscale Lake","V Sandscale Conduit","V Sandscale Sea","V Sandscale Conduit","V Sandscale Bank"],{"fish":290000,"imbue":190000,"alms":290000},20,[]],["highroot_lizardman_raid","The Highroot Raid",{"slay":80,"mine":80,"forage":80},null,["V Highroot Bank","V Highroot Grove","V Highroot Mine","K fell_lizardman","V Highroot Grove","K fell_lizardman","V Highroot Seaside","V Highroot Mine","V Highroot Grove","V Highroot Bank"],{"mine":168000,"forage":120000,"alms":168000},20,[]],["pinewrap_deep_grove","The Deep Grove",{"forage":80,"craft":80},null,["V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank","V Pinewrap Wilds","V Pinewrap Workshop","V Pinewrap Bank"],{"forage":190000,"craft":270000,"alms":270000},20,[]],["winteredge_long_supply","The Long Supply",{"slay":80,"discover":80,"fish":60,"cook":80},null,["V Glowrock Bank","V Winteredge Venture","V Winteredge Coast","K fell_lizardman","V Glowrock Bank","V Winteredge Venture","K fell_lizardman","V Winteredge Kitchen","V Winteredge Coast","V Winteredge Venture","V Glowrock Bank"],{"discover":155000,"cook":245000,"alms":245000},20,[]],["veilbridge_rift_seal","The Rift Seal",{"invoke":90,"imbue":80},null,["V Veilbridge Bank","V Veilbridge Rift","V Veilbridge Conduit","V Veilbridge Bank","V Driftmast Bank","V Driftmast Obelisk","V Driftmast Bank","V Veilbridge Bank","V Veilbridge Rift","V Veilbridge Conduit","V Veilbridge Bank"],{"invoke":275000,"imbue":315000,"alms":315000},20,[]],["highroot_ancient_lizardman_hunt","The Ancient Lizardman",{"slay":90,"forage":80,"mine":80,"bard":90},"highroot_lizardman_raid",["V Highroot Bank","V Highroot Court","V Highroot Grove","V Highroot Mine","V Highroot Court","V Highroot Grove","K ancient_lizardman","V Highroot Trail","V Highroot Court","V Highroot Grove","V Highroot Bank"],{"forage":315000,"bard":450000,"alms":450000},20,[]],["ancient_polite_farewell","A Polite Farewell",{"invoke":95,"slay":98},"winteredge_polite_audience",["V Winteredge Bank","V Winteredge Venture","V Winteredge Trail","K ancient_lizardman","V Winteredge Campfire","K ancient_vampire","V Winteredge Venture","V Winteredge Bank"],{"invoke":105000,"discover":115000,"bard":185000,"alms":185000},20,[]],["archrest_cartograph_expedition","Archrest Cartograph Expedition",{"discover":50},null,["V Archrest Bank","V Archrest Survey","V Archrest Tavern","V Archrest Cartograph","V Archrest Bank"],{"discover":19000,"bard":30000,"alms":30000},20,[]],["coastal_salt_map","The Salt-Stained Map",{"fish":60,"forage":50},null,["V Cropshore Bank","V Cropshore Seaside","V Woodwater Seaside","V Shadeshore Coast","V Shadeshore Den","V Cropshore Bank"],{"fish":67000,"forage":47000,"alms":67000},20,[]],["cooks_seven_pans","The Cook's Five Pans",{"cook":50},null,["V Farmhold Hearth","V Fernstead Hearth","V Giantkeep Hearth","V Duneridge Hearth","V Battlefrost Hearth"],{"cook":55000,"alms":55000},20,[]],["cropshore_smaller_racket","The Smaller Racket",{"plunder":55},"longha_fence_new_tip",["V Cropshore Bank","V Cropshore Seaside","V Cropshore Field","V Cropshore Bank","V Cropshore Seaside"],{"plunder":46000,"farm":46000,"fish":46000,"alms":46000},20,[]],["fernstead_feast_competition","Fernstead Feast Competition",{"cook":25},null,["V Fernstead Bank","V Fernstead Stalls","V Fernstead Hearth","V Fernstead Bank"],{"cook":5600,"barter":5600,"alms":5600},20,[]],["foragers_long_path","The Forager's Long Path",{"forage":40},null,["V Breakwood Grove","V Fernstead Thicket","V Pebblehill Thicket","V Drypocket Thicket","V Riverwatch Meadow"],{"forage":15500,"alms":15500},20,[]],["gallowfrost_miners_banquet","Gallowfrost Miners' Banquet",{"cook":45},null,["V Gallowfrost Bank","V Gallowfrost Kitchen","V Gallowfrost Vein","V Gallowfrost Kitchen","V Gallowfrost Bank"],{"cook":19000,"mine":19000,"alms":19000},20,[]],["giantkeep_pinnacle_view","Giantkeep Pinnacle View",{"discover":70,"vigor":80},null,["V Giantkeep Bank","V Giantkeep Cartograph","V Giantkeep Hearth","V Giantkeep Cartograph","V Giantkeep Pinnacle","V Giantkeep Bank"],{"discover":87000,"vigor":138000,"alms":138000},20,[]],["hillfarm_goose_problem","The Goose Problem",{"farm":1},null,["V Hillfarm Bank","V Hillfarm Garden","V Hillfarm Greenhouse"],{"farm":525,"alms":525},20,[]],["icemast_ice_fishing_master","Icemast Ice Fishing Master",{"fish":55},null,["V Icemast Bank","V Icemast Lake","V Icemast Kitchen","V Icemast Lake","V Icemast Bank"],{"fish":61000,"cook":61000,"alms":61000},20,[]],["icevein_frozen_seam","Icevein Frozen Seam",{"mine":60},null,["V Icevein Bank","V Icevein Prospect","V Icevein Mine","V Icevein Vein","V Icevein Bank"],{"mine":109000,"discover":68500,"alms":109000},20,[]],["kindleholm_wagon_wheel","The Wagon Wheel",{"bard":10},null,["V Kindleholm Bank","V Kindleholm Inn","V Kindleholm Bank"],{"bard":2100,"alms":2100},20,[]],["littlecamp_deep_hollows","Littlecamp Deep Hollows",{"forage":50,"discover":50},null,["V Littlecamp Bank","V Littlecamp Cartograph","V Littlecamp Hollows","V Littlecamp Patch","V Littlecamp Hollows"],{"forage":19500,"discover":17500,"alms":19500},20,[]],["longha_fence_new_tip","The Fence's New Tip",{"plunder":30},null,["V Longha Bank","V Longha Alley","V Cropshore Bank","V Cropshore Seaside"],{"plunder":16500,"fish":16500,"alms":16500},20,[]],["longha_vanishing_letters","The Vanishing Letters",{"barter":55,"bard":40,"plunder":20},null,["V Longha Bank","V Longha Market","V Longha Shops","V Longha Court","V Longha Alley","V Longha Bank"],{"barter":34000,"bard":34000,"plunder":34000,"alms":34000},20,[]],["master_bards_circuit","The Master Bard's Circuit",{"bard":65},null,["V Longha Court","V Shortha Court","V Highroot Court","V Glowrock Court","V Sandport Theatre","V Stillport Theatre"],{"bard":129000,"alms":129000},20,[]],["merryholm_obelisk_resonance","Merryholm Obelisk Resonance",{"invoke":60},null,["V Merryholm Bank","V Merryholm Obelisk","V Merryholm Conduit","V Merryholm Obelisk","V Merryholm Bank"],{"invoke":77000,"imbue":89000,"alms":89000},20,[]],["pinegap_brewer_killer","The Pinegap Cellar",{"brew":40,"discover":40,"farm":40},null,["V Pinegap Bank","V Pinegap Prospect","V Pinegap Plot","V Longha Brewery","V Pinegap Bank"],{"brew":28000,"discover":17500,"farm":28000,"alms":28000},20,[]],["pinegap_pickled_eels","The Pickled Eels",{"brew":20,"cook":20},null,["V Pinegap Bank","V Pinegap Hearth","V Archrest Cauldron"],{"brew":5800,"cook":5800,"alms":5800},20,[]],["redhelm_nephew_recovery","The Nephew",{"plunder":65,"slay":74},"shortha_nephew_missing",["V Redhelm Bank","V Redhelm Stalls","V Redhelm Workshop","V Redhelm Hideout","K fell_orc","V Redhelm Bank"],{"plunder":135000,"alms":135000},20,[]],["seasonfort_craft_fair","Seasonfort Craft Fair",{"craft":35},null,["V Seasonfort Bank","V Seasonfort Studio","V Seasonfort Patch","V Seasonfort Studio"],{"craft":18500,"forage":13000,"alms":18500},20,[]],["shortha_nephew_missing","The Captain's Nephew",{"discover":40},null,["V Shortha Southbank","V Shortha Alley","V Shortha Valley","V Redhelm Campfire"],{"discover":19000,"vigor":30500,"bard":30500,"alms":30500},20,[]],["silent_imbue_circuit","The Silent Imbue Circuit",{"imbue":55},null,["V Veilbridge Conduit","V Windhollow Conduit","V Sandscale Conduit","V Merryholm Conduit","V Farmhold Conduit"],{"imbue":39500,"alms":39500},20,[]],["splitstone_wild_feast","Splitstone Wild Feast",{"cook":20},null,["V Splitstone Bank","V Splitstone Patch","V Splitstone Spit","V Splitstone Campfire"],{"cook":5000,"forage":3500,"alms":5000},20,[]],["stillbark_tomb_echoes","Echoes Under Stillbark",{"forage":70,"invoke":65},null,["V Stillbark Bank","V Stillbark Orchard","V Breakwood Grove","V Breakwood Mine","V Stillbark Obelisk","V Stillbark Orchard","V Stillbark Bank"],{"forage":130000,"invoke":105000,"farm":184000,"alms":184000},20,[]],["the_long_brew","The Long Brew",{"brew":60},null,["V Longha Brewery","V Shortha Brewery","V Farmhold Brewery","V Battlefrost Brewery","V Sandport Brewery"],{"brew":75000,"alms":75000},20,[]],["traders_long_road","The Trader's Long Road",{"barter":50},null,["V Shortha Stalls","V Redhelm Stalls","V Longha Shops","V Sandport Shops","V Northern Shops"],{"barter":21500,"alms":21500},20,[]],["wax_seal_inquiry","The Wax Seal Inquiry",{"plunder":20,"slay":39},null,["V Longha Bank","V Longha Alley","V Shortha Southbank","V Shortha Alley","V Redhelm Prospect","K dire_orc"],{"plunder":14500,"alms":14500},20,[]],["winteredge_polite_audience","A Polite Audience",{"discover":80,"cook":80},null,["V Winteredge Bank","V Winteredge Trail","V Winteredge Venture","V Winteredge Kitchen","V Winteredge Bank"],{"vigor":235000,"discover":150000,"cook":235000,"alms":235000},20,[]],["mastery_life_spirit","Mastery: Life and Spirit",{"life":80,"spirit":80},null,["V Ruincamp Bank","V Ruincamp Campfire","V Ruincamp Spit","K feeble_spark_slime","V Sootstep Campfire","V Sootstep Spit","K feeble_ember_slime","R feeble","V Drypocket Bank","V Drypocket Spit","R dire","K fell_lesser_demon"],{"life":300000,"spirit":300000},150,["enchanted_salve_q1","enchanted_relic_q1"]],["mastery_strike_heft","Mastery: Strike and Heft",{"strike":80,"heft":80},null,["V Wanderrest Bank","V Wanderrest Patch","K feeble_goblin","V Wanderrest Trail","K dire_goblin","V Ridgemill Spit","V Ridgemill Bank","K feeble_skeleton","R feeble","R dire","V Grainrock Anvil","K fell_orc"],{"strike":300000,"heft":300000},150,["enchanted_pommel_q1","enchanted_grip_q1"]],["mastery_sight_draw","Mastery: Sight and Draw",{"sight":80,"draw":80},null,["V Icecap Bank","V Icecap Workbench","V Icemast Prospect","K dire_gnoll","V Timberchill Patch","V Timberchill Yard","K feeble_golem","R feeble","V Snowthorn Spit","V Snowthorn Bank","R dire","K fell_gnoll"],{"sight":300000,"draw":300000},150,["enchanted_notch_q1","enchanted_bowstring_q1"]],["mastery_focus_surge","Mastery: Focus and Surge",{"focus":80,"surge":80},null,["V Veilbridge Bank","V Veilbridge Fragment","V Veilbridge Font","K feeble_imp","V Winteredge Campfire","V Winteredge Plot","K dire_lich","R feeble","V Kindleholm Sigil","V Kindleholm Bank","R dire","K fell_lesser_demon"],{"focus":300000,"surge":300000},150,["enchanted_orb_q1","enchanted_catalyst_q1"]],["mastery_dodge_defend","Mastery: Dodge and Defend",{"dodge":80,"defend":80},null,["V Pebblehill Bank","V Pebblehill Anvil","K feeble_rat","V Reefrun Alley","K feeble_ent","K dire_ent","R feeble","V Seasonfort Patch","V Seasonfort Bank","R dire","V Shiverhaven Anvil","K fell_orc"],{"dodge":300000,"defend":300000},150,["enchanted_spring_q1","enchanted_shim_q1"]],["mastery_fish_cook","Mastery: Fish and Cook",{"fish":80,"cook":80},null,["V Highroot Bank","V Highroot Spit","V Highroot Pool","V Wanderrest Stream","V Wanderrest Spit","V Wanderrest Pool","V Icevein Stream","V Icevein Hearth","V Ridgemill Spit","V Tidefield Spit","V Giantkeep Hearth","V Giantkeep Seaside"],{"fish":300000,"cook":300000},150,["enchanted_rod_q1","enchanted_skillet_q1"]],["mastery_mine_smith","Mastery: Mine and Smith",{"mine":80,"smith":80},null,["V Pinegap Bank","V Pinegap Anvil","V Ironice Quarry","V Ironice Smithy","V Snowthorn Vein","V Windhollow Quarry","V Windhollow Vein","V Frostgate Anvil","V Redhelm Vein","V Icevein Anvil","V Icevein Vein","V Frostgate Shaft"],{"mine":300000,"smith":300000},150,["enchanted_pickaxe_q1","enchanted_hammer_q1"]],["mastery_forage_craft","Mastery: Forage and Craft",{"forage":80,"craft":80},null,["V Icecap Bank","V Icecap Workbench","V Timberchill Patch","V Woodgap Patch","V Fernstead Thicket","V Splitstone Patch","V Pinegap Workbench","V Pebblehill Patch","V Pebblehill Thicket","V Seasonfort Patch","V Seasonfort Studio","V Pinewrap Wilds"],{"forage":300000,"craft":300000},150,["enchanted_sickle_q1","enchanted_chisel_q1"]],["mastery_invoke_imbue","Mastery: Invoke and Imbue",{"invoke":80,"imbue":80},null,["V Kindleholm Bank","V Kindleholm Sigil","V Kindleholm Fragment","V Glowrock Font","V Veilbridge Fragment","V Veilbridge Font","V Ruincamp Sigil","V Sootstep Sigil","V Sootstep Crystal","V Dustclaw Fragment","V Dustclaw Font","V Duneridge Rift"],{"invoke":300000,"imbue":300000},150,["enchanted_conduit_q1","enchanted_prism_q1"]],["mastery_farm_brew","Mastery: Farm and Brew",{"farm":80,"brew":80},null,["V Gilshore Bank","V Gilshore Plot","V Farmhold Plot","V Hillfarm Cauldron","V Ridgeside Plot","V Snowthorn Plot","V Fernstead Cauldron","V Archrest Cauldron","V Peakwatch Cauldron","V Pinegap Plot","V Icelock Cauldron","V Shiverhaven Apothecary"],{"farm":300000,"brew":300000},150,["enchanted_trowel_q1","enchanted_mortar_q1"]],["mastery_plunder_barter","Mastery: Plunder and Barter",{"plunder":80,"barter":80},null,["V Shortha Southbank","V Shortha Stalls","V Shortha Alley","V Giantkeep Alley","V Fernstead Alley","V Fernstead Stalls","V Longha Alley","V Reefrun Stalls","V Reefrun Alley","V Seasonfort Alley","V Shiverhaven Alley","V Pirate Market"],{"plunder":300000,"barter":300000},150,["enchanted_lockpick_q1","enchanted_scales_q1"]],["mastery_bard_discover","Mastery: Bard and Discover",{"bard":80,"discover":80},null,["V Wanderrest Bank","V Wanderrest Campfire","V Wanderrest Prospect","V Icevein Prospect","V Redhelm Campfire","V Redhelm Prospect","V Frostgate Prospect","V Frostgate Campfire","V Battlefrost Tavern","V Icecap Campfire","V Icemast Prospect","V Archrest Cartograph"],{"bard":300000,"discover":300000},150,["enchanted_instrument_q1","enchanted_lens_q1"]],["mastery_vigor_slay","Mastery: Vigor and Slay",{"vigor":80,"slay":80},null,["V Timberchill Bank","V Timberchill Yard","K feeble_golem","V Battlefrost Yard","K dire_golem","V Frostgate Yard","V Icevein Yard","K dire_skeleton","V Ironice Yard","V Breakwood Yard","K dire_ent","V Giantkeep Pinnacle"],{"vigor":300000,"slay":300000},150,["enchanted_trainers_q1","culling_knife_q1"]],["mastery_luck_alms","Mastery: Luck and Alms",{"luck":80,"alms":80},null,["V Fernstead Bank","V Fernstead Alley","V Fernstead Stalls","V Stillbark Anvil","V Stillbark Bank","V Breakwood Bank","V Breakwood Yard","V Pebblehill Patch","V Pebblehill Bank","V Reefrun Bank","V Reefrun Stalls","V Longha Market"],{"luck":300000,"alms":300000},150,["lucky_charm_q1","enchanted_censer_q1"]],["mastery_delve_fortify","Mastery: Delve and Fortify",{"delve":80,"fortify":80},null,["V Duneridge Bank","V Duneridge Campfire","R feeble","R gauntlet","V Icevein Bank","V Icevein Workbench","R dire","R gauntlet","V Highroot Bank","R savage","R gauntlet","R fell"],{"delve":300000,"fortify":300000},150,["enchanted_skull_q1","enchanted_fortification_q1"]],["mastery_trial_feeble","Mastery: The Feeble Trial",{"life":20,"spirit":20,"strike":20,"heft":20,"sight":20,"draw":20,"focus":20,"surge":20,"dodge":20,"defend":20,"fish":20,"cook":20,"mine":20,"smith":20,"forage":20,"craft":20,"invoke":20,"imbue":20,"farm":20,"brew":20,"plunder":20,"barter":20,"bard":20,"discover":20,"vigor":20,"slay":20,"luck":20,"alms":20,"delve":20,"fortify":20},null,["V Fernstead Bank","V Fernstead Hearth","V Fernstead Stalls","V Fernstead Field","V Fernstead Thicket","V Woodgap Survey","V Ironice Smithy","V Ironice Quarry","V Splitstone Campfire","V Pinegap Alley","V Pinegap Crystal","R feeble"],{"life":10000,"spirit":10000,"strike":10000,"heft":10000,"sight":10000,"draw":10000,"focus":10000,"surge":10000,"dodge":10000,"defend":10000,"fish":10000,"cook":10000,"mine":10000,"smith":10000,"forage":10000,"craft":10000,"invoke":10000,"imbue":10000,"farm":10000,"brew":10000,"plunder":10000,"barter":10000,"bard":10000,"discover":10000,"vigor":10000,"slay":10000,"luck":10000,"alms":10000,"delve":10000,"fortify":10000},100,["lucky_stamp"]],["mastery_trial_dire","Mastery: The Dire Trial",{"life":40,"spirit":40,"strike":40,"heft":40,"sight":40,"draw":40,"focus":40,"surge":40,"dodge":40,"defend":40,"fish":40,"cook":40,"mine":40,"smith":40,"forage":40,"craft":40,"invoke":40,"imbue":40,"farm":40,"brew":40,"plunder":40,"barter":40,"bard":40,"discover":40,"vigor":40,"slay":40,"luck":40,"alms":40,"delve":40,"fortify":40},"mastery_trial_feeble",["V Timberchill Bank","V Timberchill Expedition","V Icemast Kitchen","V Icemast Lake","V Battlefrost Smithy","V Battlefrost Brewery","V Battlefrost Tavern","V Windhollow Rift","V Windhollow Conduit","V Windhollow Greenhouse","V Icevein Mine","R dire"],{"life":25000,"spirit":25000,"strike":25000,"heft":25000,"sight":25000,"draw":25000,"focus":25000,"surge":25000,"dodge":25000,"defend":25000,"fish":25000,"cook":25000,"mine":25000,"smith":25000,"forage":25000,"craft":25000,"invoke":25000,"imbue":25000,"farm":25000,"brew":25000,"plunder":25000,"barter":25000,"bard":25000,"discover":25000,"vigor":25000,"slay":25000,"luck":25000,"alms":25000,"delve":25000,"fortify":25000},125,["bounty_seal"]],["mastery_trial_savage","Mastery: The Savage Trial",{"life":60,"spirit":60,"strike":60,"heft":60,"sight":60,"draw":60,"focus":60,"surge":60,"dodge":60,"defend":60,"fish":60,"cook":60,"mine":60,"smith":60,"forage":60,"craft":60,"invoke":60,"imbue":60,"farm":60,"brew":60,"plunder":60,"barter":60,"bard":60,"discover":60,"vigor":60,"slay":60,"luck":60,"alms":60,"delve":60,"fortify":60},"mastery_trial_dire",["V Shortha Northbank","V Shortha Workshop","V Shortha Theatre","V Shortha Rift","V Shortha Heist","V Shortha Kitchen","V Gilshore Grove","V Gilshore Seaside","V Farmhold Conduit","V Farmhold Valley","V Riverwatch Foundry","R savage"],{"life":50000,"spirit":50000,"strike":50000,"heft":50000,"sight":50000,"draw":50000,"focus":50000,"surge":50000,"dodge":50000,"defend":50000,"fish":50000,"cook":50000,"mine":50000,"smith":50000,"forage":50000,"craft":50000,"invoke":50000,"imbue":50000,"farm":50000,"brew":50000,"plunder":50000,"barter":50000,"bard":50000,"discover":50000,"vigor":50000,"slay":50000,"luck":50000,"alms":50000,"delve":50000,"fortify":50000},150,["masters_writ"]],["mastery_trial_fell","Mastery: The Fell Trial",{"life":70,"spirit":70,"strike":70,"heft":70,"sight":70,"draw":70,"focus":70,"surge":70,"dodge":70,"defend":70,"fish":70,"cook":70,"mine":70,"smith":70,"forage":70,"craft":70,"invoke":70,"imbue":70,"farm":70,"brew":70,"plunder":70,"barter":70,"bard":70,"discover":70,"vigor":70,"slay":70,"luck":70,"alms":70,"delve":70,"fortify":70},"mastery_trial_savage",["V Giantkeep Bank","V Giantkeep Orchard","V Stillbark Sea","V Stillbark Obelisk","V Longha Underground","V Longha Market","V Longha Foundry","V Longha Court","V Syndicate Atelier","V Sandscale Wilds","V Sandscale Valley","R fell"],{"life":100000,"spirit":100000,"strike":100000,"heft":100000,"sight":100000,"draw":100000,"focus":100000,"surge":100000,"dodge":100000,"defend":100000,"fish":100000,"cook":100000,"mine":100000,"smith":100000,"forage":100000,"craft":100000,"invoke":100000,"imbue":100000,"farm":100000,"brew":100000,"plunder":100000,"barter":100000,"bard":100000,"discover":100000,"vigor":100000,"slay":100000,"luck":100000,"alms":100000,"delve":100000,"fortify":100000},175,["fourth_option","globe_of_skills_t1"]],["mastery_trial_ancient","Mastery: The Ancient Trial",{"life":80,"spirit":80,"strike":80,"heft":80,"sight":80,"draw":80,"focus":80,"surge":80,"dodge":80,"defend":80,"fish":80,"cook":80,"mine":80,"smith":80,"forage":80,"craft":80,"invoke":80,"imbue":80,"farm":80,"brew":80,"plunder":80,"barter":80,"bard":80,"discover":80,"vigor":80,"slay":80,"luck":80,"alms":80,"delve":80,"fortify":80},"mastery_life_spirit",["V Sootstep Bank","V Sootstep Hollows","V Sootstep Ledge","V Ruincamp Coast","V Ruincamp Cartograph","V Veilbridge Arc","V Winteredge Kitchen","V Lastlight Obelisk","V Glowrock Court","V Shiverhaven Apothecary","V Pirate Market","R ancient"],{"life":150000,"spirit":150000,"strike":150000,"heft":150000,"sight":150000,"draw":150000,"focus":150000,"surge":150000,"dodge":150000,"defend":150000,"fish":150000,"cook":150000,"mine":150000,"smith":150000,"forage":150000,"craft":150000,"invoke":150000,"imbue":150000,"farm":150000,"brew":150000,"plunder":150000,"barter":150000,"bard":150000,"discover":150000,"vigor":150000,"slay":150000,"luck":150000,"alms":150000,"delve":150000,"fortify":150000},200,["globe_of_skills_t2","enchanted_lantern_q1"]]];


// ===== planner.js =====
// Scapewatch Coach planner: picks one option per queue slot AND the run order, maximising weighted XP/hr.
// Port of the scapewatch-task-order plan.py (real bank-to-bank walking paths).
(function (root) {
  'use strict';
  const AB = { fi: 'fish', co: 'cook', mi: 'mine', sm: 'smith', fo: 'forage', cr: 'craft', in: 'invoke', im: 'imbue',
    fa: 'farm', br: 'brew', pl: 'plunder', ba: 'barter', bd: 'bard', di: 'discover', vi: 'vigor' };

  function loadWorld(text) {
    const banks = [], Drows = [], nodes = {};
    for (const raw of text.split('\n')) {
      const line = raw.replace(/\r$/, '');
      if (!line || line.startsWith('#')) continue;
      const p = line.split('|');
      if (/^B\d+$/.test(p[0])) {
        const [x, y] = p[2].split(',').map(Number);
        banks.push(p[1]);
        nodes[p[1].toLowerCase()] = { name: p[1], t: 'B', x, y, b: banks.length - 1, w: 0, sk: {} };
      } else if (/^D\d+$/.test(p[0])) {
        Drows.push(p[1].split(',').filter(Boolean).map(v => 10 * Number(v)));
      } else {
        const [x, y] = p[2].split(',').map(Number);
        const sk = {};
        (p[5] || '').replace(/([A-Z][a-z])(\d+)-(\d+)/g, (m, c, lo, hi) => { sk[AB[c.toLowerCase()]] = [Number(lo), Number(hi)]; });
        nodes[p[0].toLowerCase()] = { name: p[0], t: p[1], x, y, b: p[3] === '' ? null : Number(p[3]), w: Number(p[4]), sk };
      }
    }
    const n = banks.length, D = Array.from({ length: n }, () => new Array(n).fill(0));
    Drows.forEach((row, i) => row.forEach((d, k) => { D[i][i + 1 + k] = d; D[i + 1 + k][i] = d; }));
    const bl = banks.map(b => nodes[b.toLowerCase()]);
    for (const nd of Object.values(nodes)) {
      if (nd.b === null) { // raids / fortress: nearest bank, straight line x1.3
        let bi = 0, bd = Infinity;
        bl.forEach((b, i) => { const d = Math.hypot(b.x - nd.x, b.y - nd.y); if (d < bd) { bd = d; bi = i; } });
        nd.b = bi; nd.w = Math.round(1.3 * bd);
      }
    }
    return { nodes, D };
  }

  function findNode(world, q) {
    if (!q) return null;
    const k = q.toLowerCase().trim();
    if (world.nodes[k]) return world.nodes[k];
    let hits = Object.entries(world.nodes).filter(([kk]) => kk.includes(k));
    if (hits.length === 1) return hits[0][1];
    const toks = k.split(/\s+/);
    hits = Object.entries(world.nodes).filter(([kk]) => toks.every(t => kk.includes(t)));
    return hits.length === 1 ? hits[0][1] : null;
  }

  function makeTravel(world, vigor, speedPct) {
    const speed = (10 + (vigor + 1) * (0.1 + 0.0005 * vigor)) * (1 + (speedPct || 0) / 100);
    const px = (a, b) => {
      if (a === b) return 0;
      if (a.b === b.b) return Math.min(1.25 * Math.hypot(a.x - b.x, a.y - b.y), a.w + b.w);
      return a.w + world.D[a.b][b.b] + b.w;
    };
    return { speed, T: (a, b) => px(a, b) / speed };
  }

  // 1.16: one leg of the route, from where the last task ENDED to where this task starts working.
  // A task that banks ends at its nearest bank (o.end); a processing task collects its materials at the bank on the
  // way in (o.via). Long walks between towns already pass through those banks, so this costs nothing extra there.
  function leg(travel, from, o) {
    if (!o || !o.node) return travel.T(from, o);
    return o.via ? travel.T(from, o.via) + travel.T(o.via, o.node) : travel.T(from, o.node);
  }
  const endOf = o => (o && o.node ? o.end || o.node : o);

  // Held-Karp shortest open path from start through all points. Returns {order, cost}.
  function bestOrder(M, idx) { // M[i][j] travel time; index 0 = start; idx = list of point indices
    const n = idx.length;
    if (n === 0) return { order: [], cost: 0 };
    if (n > 10) return nn2opt(M, idx);
    const FULL = 1 << n, INF = 1e18;
    const dp = new Float64Array(FULL * n).fill(INF), par = new Int8Array(FULL * n).fill(-1);
    for (let j = 0; j < n; j++) dp[(1 << j) * n + j] = M[0][idx[j]];
    for (let mask = 1; mask < FULL; mask++) {
      for (let j = 0; j < n; j++) {
        const v = dp[mask * n + j];
        if (v >= INF || !(mask & (1 << j))) continue;
        for (let k = 0; k < n; k++) {
          if (mask & (1 << k)) continue;
          const nm = mask | (1 << k), c = v + M[idx[j]][idx[k]];
          if (c < dp[nm * n + k]) { dp[nm * n + k] = c; par[nm * n + k] = j; }
        }
      }
    }
    let best = INF, last = -1, mask = FULL - 1;
    for (let j = 0; j < n; j++) if (dp[mask * n + j] < best) { best = dp[mask * n + j]; last = j; }
    const order = [];
    while (last >= 0) { order.push(idx[last]); const p = par[mask * n + last]; mask &= ~(1 << last); last = p; }
    return { order: order.reverse(), cost: best };
  }
  function nn2opt(M, idx) {
    const left = idx.slice(), order = []; let p = 0;
    while (left.length) { let bi = 0; left.forEach((v, i) => { if (M[p][v] < M[p][left[bi]]) bi = i; }); p = left[bi]; order.push(p); left.splice(bi, 1); }
    const cost = o => { let c = 0, q = 0; for (const v of o) { c += M[q][v]; q = v; } return c; };
    let imp = true, cur = order;
    while (imp) {
      imp = false;
      for (let a = 0; a < cur.length - 1; a++) for (let b = a + 2; b <= cur.length; b++) {
        const o2 = cur.slice(0, a).concat(cur.slice(a, b).reverse(), cur.slice(b));
        if (cost(o2) < cost(cur) - 1e-6) { cur = o2; imp = true; }
      }
    }
    return { order: cur, cost: cost(cur) };
  }

  // slots: [[opt,...],...]; opt = {node, secs, xp, slayXp, bankSecs, lucky, quest, ...}
  function plan(slots, start, travel, cfg) {
    const slw = cfg.slayWeight, tol = cfg.keepFlaggedPct / 100, reorder = cfg.reorder !== false;
    // flat point list: 0 = start
    const pts = [start]; const optIds = slots.map(s => s.map(o => { pts.push(o.node); return pts.length - 1; }));
    const flat = [null]; slots.forEach(s => s.forEach(o => flat.push(o)));
    const M = pts.map((a, i) => pts.map((b, j) => (j === 0 ? 0 : leg(travel, i === 0 ? start : endOf(flat[i]), flat[j]))));
    // Tasks at the same spot (e.g. two "Kill … Feeble Zombie" slots) always run back to back, biggest first.
    // By the triangle inequality this never adds walking.
    const groupSameNode = r => {
      const groups = new Map();
      for (const v of r.order) { const key = flat[v].node.name; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(v); }
      const order = [];
      for (const g of groups.values()) order.push(...g.sort((a, b) => (flat[b].qty || 0) - (flat[a].qty || 0)));
      let c = 0, q = 0; for (const v of order) { c += M[q][v]; q = v; }
      return c <= r.cost + 1e-6 ? { order, cost: c } : r;
    };
    const valOf = o => (o.wxp !== undefined ? o.wxp : o.xp + slw * o.slayXp);
    // Score one run order. Order matters for two things:
    //  - Bard rolls a scroll, Discover uses it: a Bard task while a scroll is already held is worth nothing.
    //    1.20: and a Discover task with NO scroll held (none banked, no Bard earlier in this order) is worth nothing
    //    either — there are no pages to follow to a chest (cfg.discoverNeedsScroll, on by default).
    //  - Quest steps: a quest has ONE step pointer. A task only pays its step's reward if it IS the current step
    //    when it runs; that moves the pointer on. A 2nd task for the same step pays nothing; a later step's task
    //    pays only if the steps before it ran earlier in this order.
    const scoreOrder = (order, idx) => {
      let cost = 0, q = 0; for (const v of order) { cost += M[q][v]; q = v; }
      let held = cfg.scrollCount !== undefined && cfg.scrollCount !== null ? cfg.scrollCount : (cfg.hasScroll ? 1 : 0); const bad = new Set(), qDead = new Set(), qHit = new Map();
      const ptr = Object.assign({}, cfg.questPtr || {});
      let work = 0, xp = 0, sl = 0, fl = 0, wx = 0, lump = 0;
      // 1.15: materials and food simulated through the run order. A processing task only gets full XP for the
      // materials still in the bank when it runs (earlier tasks may use them up, earlier gathering may add to them);
      // the rest falls back to scrap at half XP. Kill tasks eat food; Cook tasks add it.
      const stock = cfg.stock ? Object.assign({}, cfg.stock) : null;
      const short = new Map(), fed = new Map(), foodOut = new Map(); let shortFix = 0, foodFix = 0;
      let food = cfg.food !== undefined && cfg.food !== null ? cfg.food : null, foodLow = food;
      const makes = new Set(), cooks = order.some(v => flat[v].foodOut > 0);
      for (const v of order) { const o = flat[v]; if (o.matOut && o.matOut.id) makes.add(o.matOut.id); }
      const bards = order.some(v => flat[v].skill === 'bard');
      // 2.1.2: scrolls by tier. Bard is worth as much as the share of its scrolls you still have room for; Discover as much
      // as the share of its steps you have scrolls for. Walked in run order, so doing one makes room or work for the other.
      const S = cfg.scr ? { held: Object.assign({}, cfg.scr.held), left: Object.assign({}, cfg.scr.left) } : null;
      const useScr = (skill, tier, n) => {
        const top = Math.min(10, tier + 1); if (!(n > 0)) return 1;
        if (skill === 'bard') {
          const each = n / (top + 1); let ok = 0;
          for (let t = 0; t <= top; t++) { const a = Math.max(0, Math.min(each, cfg.scr.cap - (S.held[t] || 0))); S.held[t] = (S.held[t] || 0) + a; S.left[t] = (S.left[t] || 0) + a * Math.ceil((t + 1) / 2); ok += a; }
          return ok / n;
        }
        let av = 0; for (let t = 0; t <= top; t++) av += S.left[t] || 0;
        const use = Math.min(av, n), f = av > 0 ? use / av : 0;
        for (let t = 0; t <= top; t++) if (S.left[t]) { S.left[t] *= 1 - f; S.held[t] *= 1 - f; }
        return use / n;
      };
      if (S && cfg.scr.cur) useScr(cfg.scr.cur.skill, cfg.scr.cur.scT, cfg.scr.cur.scN);
      // 2.6: with cfg.scrollMax or more scrolls held, another Bard is worth nothing, and every useful Discover goes before
      // it however long the walk is (inv counts the pairs that are the wrong way round). Once the Discovers before it have
      // brought the pile under the limit, Bard counts again. Bard for the quest step you're on is left alone.
      const sMax = cfg.scrollMax > 0 ? cfg.scrollMax : Infinity, pile = () => (S ? Object.values(S.held).reduce((a, x) => a + x, 0) : held);
      const full = new Set(); let inv = 0, early = 0;
      for (const v of order) {
        const o = flat[v], over = o.skill === 'bard' && pile() >= sMax - 1e-6;
        let mf = 1, sim = false;
        if (stock && o.matIn && o.matIn.id && o.matIn.id in stock) {
          sim = true;
          const have = Math.max(0, stock[o.matIn.id]), need = o.matIn.need, use = Math.min(have, need);
          stock[o.matIn.id] = have - use;
          if (need > use) { mf = 1 - 0.5 * (need - use) / need; short.set(v, { need, have }); if (makes.has(o.matIn.id)) shortFix++; }
          else if (have > (cfg.stock[o.matIn.id] || 0) - 1e-9 && need > (cfg.stock[o.matIn.id] || 0)) fed.set(v, true);
        }
        if (stock && o.matOut && o.matOut.id && o.matOut.id in stock) stock[o.matOut.id] += o.matOut.n;
        if (food !== null) {
          if (o.foodUse) { food -= o.foodUse; if (food < 0) { foodOut.set(v, -food); if (cooks) foodFix++; } }
          if (o.foodOut) food += o.foodOut * mf;
          foodLow = Math.min(foodLow, food);
        }
        const xpU = sim ? o.xpFull * mf : o.xp, wxU = sim ? o.wxpFull * mf : null;
        let sf = 1;
        if (S && (o.skill === 'bard' || (o.skill === 'discover' && cfg.discoverNeedsScroll))) { sf = useScr(o.skill, o.scT || 0, o.scN || 0); if (sf < 0.15) bad.add(v); if (sf < 0.6) shortFix++; }
        else if (S && o.skill === 'discover') useScr('discover', o.scT || 0, o.scN || 0);
        else if (o.skill === 'bard') { if (held > 0) bad.add(v); held++; }
        else if (o.skill === 'discover') { if (held <= 0 && cfg.discoverNeedsScroll) { bad.add(v); if (bards) shortFix++; } held = Math.max(0, held - 1); }
        // 2.1.1: a task can hold several quests and several steps of one quest. Per quest it pays at most one step, and only
        // the step you're on at that moment of the run.
        let qOk = false;
        if (o.qs) {
          const hits = [];
          for (const e of o.qs) {
            if (e.off || hits.some(h => h.k === e.k)) continue;
            const cur = ptr[e.k] !== undefined ? ptr[e.k] : (e.future ? null : e.n);
            if (cur !== null && e.n === cur) { hits.push(e); ptr[e.k] = e.n + 1; }
          }
          if (hits.length) { qOk = true; qHit.set(v, hits); for (const e of hits) lump += e.lump || 0; } else qDead.add(v);
        }
        if (over) { bad.add(v); full.add(v); if (!qOk) early++; }
        else if (o.skill === 'discover' && !bad.has(v)) inv += early;
        work += o.secs + o.bankSecs; xp += xpU; sl += o.slayXp;
        // running out of food mid-fight: count only a quarter of that kill task (you'd have to stop and restock)
        if (!bad.has(v)) wx += (wxU !== null ? wxU : valOf(o)) * sf * (foodOut.has(v) ? 0.25 : 1);
        if (!o.low && (o.lucky || qOk)) fl++;   // 1.22.1: quests outside Quest focus don't count as kept picks
      }
      let qFix = 0;   // a step that would pay if its task ran later in this order
      for (const v of order) if (flat[v].qs) for (const e of flat[v].qs) if (!e.off && ptr[e.k] === e.n && !(qHit.get(v) || []).some(h => h.k === e.k)) qFix++;
      const tot = work + cost; let late = 0; if (S) order.forEach((v, i) => { if (bad.has(v)) late += 0.01 * (order.length - 1 - i) / order.length; });
      return { order, cost, bad, full, inv, qDead, qHit, qFix, short, fed, foodOut, foodEnd: food, foodLow, fix: shortFix + foodFix, work, xp, sl, fl, lump, score: wx / tot * 3600 * (1 - Math.min(0.05, late)) + lump, xph: (xp + sl) / tot * 3600 };
    };
    const evaluate = pk => {
      const idx = pk.map((k, i) => optIds[i][k]);
      let r;
      if (reorder) r = groupSameNode(bestOrder(M, idx));
      else { let c = 0, q = 0; for (const v of idx) { c += M[q][v]; q = v; } r = { order: idx, cost: c }; }
      let best = scoreOrder(r.order, idx);
      // something is wasted (Bard with a scroll held, Discover with none, or a quest step out of turn): try moving
      // single tasks (also when materials or food run short and another task in this queue could cover it if run earlier)
      for (let guard = 0; reorder && guard < (best.bad.size || best.qFix ? idx.length : 2) && (best.bad.size || best.qFix || best.fix); guard++) {
        let imp = null;
        const ord = best.order;
        for (let a = 0; a < ord.length; a++) for (let b = 0; b < ord.length; b++) {
          if (a === b) continue;
          const o2 = ord.slice(); const [x] = o2.splice(a, 1); o2.splice(b, 0, x);
          const sc = scoreOrder(o2, idx);
          const than = imp || best;
          if (sc.inv < than.inv || (sc.inv === than.inv && sc.score > than.score + 1e-6)) imp = sc;
        }
        if (!imp) break;
        best = imp;
      }
      const b = best;
      // one-time rewards (a quest's reward share) are added once, not spread over the queue's time,
      // so they decide whether to take the quest pick without making short, low-XP picks look better elsewhere
      const byOpt = m => new Map([...m].map(([v, x]) => [flat[v], x]));
      return { pk, order: b.order.map(v => flat[v]), wasted: [...b.bad].map(v => flat[v]), scrollFull: [...b.full].map(v => flat[v]), questDead: [...b.qDead].map(v => flat[v]), questHit: byOpt(b.qHit),
        short: byOpt(b.short), fed: byOpt(b.fed), foodOut: byOpt(b.foodOut), foodEnd: b.foodEnd, foodLow: b.foodLow,
        walk: b.cost, work: b.work, xp: b.xp, slay: b.sl, flags: b.fl, lump: b.lump, score: b.score, xph: b.xph };
    };
    const n = slots.length;
    let combos = 1; slots.forEach(s => { combos *= s.length; });
    let cands = [], evFn = null, seenAll = null;
    if (n === 0) return null;
    if (n <= 7 && combos <= 2200) {
      const pk = new Array(n).fill(0);
      const rec = i => { if (i === n) { cands.push(evaluate(pk.slice())); return; } for (let k = 0; k < slots[i].length; k++) { pk[i] = k; rec(i + 1); } };
      rec(0);
    } else { // local search over picks, two objectives (pure score, then keep-flagged)
      const seen = new Map(); seenAll = seen;
      const ev = pk => { const key = pk.join(','); if (!seen.has(key)) seen.set(key, evaluate(pk)); return seen.get(key); };
      const climb = (obj, startPk) => {
        let pk = startPk, imp = true;
        while (imp) {
          imp = false;
          for (let i = 0; i < n; i++) for (let k = 0; k < slots[i].length; k++) {
            if (k === pk[i]) continue;
            const q = pk.slice(); q[i] = k;
            if (obj(ev(q)) > obj(ev(pk)) + 1e-9) { pk = q; imp = true; }
          }
        }
        return pk;
      };
      // phone 2.0: a fixed-seed shuffle, so the same queue always gets the same answer (no flip-flopping between taps)
      let seed = 2463534242; const rand = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
      const rnd = () => slots.map(s => Math.floor(rand() * s.length));
      let bestPure = null;
      for (let r = 0; r < 24; r++) { const pk = climb(c => c.score, r ? rnd() : slots.map(() => 0)); const c = ev(pk); if (!bestPure || c.score > bestPure.score) bestPure = c; }
      const thr = bestPure.score * (1 - tol);
      const flagObj = c => (c.score >= thr ? 1e6 * c.flags + c.score : c.score - 1e9);
      const flagStart = slots.map(s => { const f = s.findIndex(o => o.lucky || o.quest); return f >= 0 ? f : 0; });
      for (let r = 0; r < 12; r++) climb(flagObj, r ? rnd() : flagStart);
      cands = [...seen.values()]; evFn = ev;
    }
    cands.sort((a, b) => b.score - a.score);
    const top = cands[0], thr = top.score * (1 - tol);
    const ok = cands.filter(c => c.score >= thr);
    let chosen = ok[0];
    for (const c of ok) if (c.flags > chosen.flags || (c.flags === chosen.flags && c.score > chosen.score)) chosen = c;
    // 1.16: what the WHOLE plan (picks, run order, walking, bank trips, quests, materials) is worth if you pick a
    // given option instead: the best plan found that uses it. Exact when every combination was tried; otherwise
    // every single swap from the chosen plan is tried first, so each option has at least that.
    if (evFn) { for (let i = 0; i < n; i++) for (let k = 0; k < slots[i].length; k++) if (k !== chosen.pk[i]) { const q = chosen.pk.slice(); q[i] = k; evFn(q); } cands = [...seenAll.values()]; }
    const alt = new Map();
    for (const c of cands) c.pk.forEach((k, i) => { const o = slots[i][k], v = alt.get(o); if (!v || c.score > v.score) alt.set(o, { score: c.score, xph: c.xph, c }); });   // 1.22: keep the plan itself, so the Coach can say WHY it lost
    return { chosen, top, speed: travel.speed, alt };
  }

  root.SWPlanner = { loadWorld, findNode, makeTravel, plan, bestOrder, leg, endOf };
})(typeof window !== 'undefined' ? window : globalThis);


// ===== content.js =====
// Scapewatch Coach: read-only helper. It only READS the page (the hidden task tooltips the game already
// renders) and the game's public data files. It never clicks, hovers, types or sends anything to the game.
(function () {
  'use strict';
  if (window.__swCoach) { const h0 = document.getElementById('sw-coach-host'); if (h0) { h0.style.display = ''; h0.style.left = ''; h0.style.top = '8px'; h0.style.right = '8px'; } return; }
  window.__swCoach = true;
  const MOBILE = window.innerWidth < 760;   // phone bookmarklet: narrow screen layout

  const P = window.SWPlanner;
  const WORLD = P.loadWorld(SW_WORLDDATA);
  const SKILLS = ['fish', 'cook', 'mine', 'smith', 'forage', 'craft', 'invoke', 'imbue', 'farm', 'brew', 'plunder', 'barter', 'bard', 'discover', 'vigor'];
  const FOCUSABLE = ['slay', ...SKILLS];
  const COMBAT = ['life', 'spirit', 'strike', 'heft', 'sight', 'draw', 'focus', 'surge', 'dodge', 'defend'];
  const NO_BANK = ['discover', 'vigor', 'kill'];
  const RAID_SK = ['delve', 'fortify'];   // 1.17: Delve = dungeons (combat raid), Fortify = the Fortress (skilling raid)
  // XP per successful action by tier (the game's curve: about +40% per tier, the same for every skill)
  const TIER_XP = [8, 12, 17, 24, 34, 49, 69, 98, 139, 197, 279];
  const tierReq = t => (t <= 0 ? 1 : t >= 10 ? 99 : t * 10);          // these don't need bank trips (still shown as a note)
  const DEFAULTS = { v: 9, tab: 'plan', focusSet: [], focusWeight: 1, nonFocusWeight: 0.6, showBadges: true, slayWeight: 1.2, keepFlaggedPct: 10, speedPct: 0,
    collectionValue: 300, invSlots: 36, showSummary: true, locks: {}, combat: true, followClicks: true, showBankTags: true, sidecar: true, foodMin: 100, restockBoost: 1.5, dropsTier: 'Feeble', dropsMob: null, dropsMissing: false, showHud: true, hudMode: MOBILE ? 'top' : 'queue', hudPos: null,
    notify: true, sound: true, collapsed: false, showSettings: false, secPerHp: 0.65, pos: null,
    size: null, textScale: 100, hudScale: 1, goals: [], lowFood: 10, runwayWarnMin: 5, creditValue: 50, lvSeen: {}, unlocked: [], qAll: false,
    useCalib: true, useWalkCalib: true, exactXp: true, unlockNudge: true, creditReserve: 25, statsTab: 'report', bankEnd: 'auto', slayPair: [], pairBoost: 25, luckyTiers: 3, luckyMinTier: 4, tierFocus: 5, focusTierFocus: 15, discoverNeedsScroll: true, scrollMax: 12,
    phoneTopic: '', phoneHook: '', phoneFix: true, phoneLow: true, phoneIdle: true, phoneLuck: true, phoneDrop: true, phoneExt: true, hideOnApps: true, hidePanelOnApps: true, fixMin: 2, tabTitle: true, showWhy: true, questFocus: null, questFocusBoost: 30 };   // 1.22 (questFocus 1.22.1)
  let cfg = { ...DEFAULTS };
  let DATA = null;
  let lastSlots = null, activeQuests = new Set();
  let awayBase = null;   // your last saved readings, to work out what happened while the game ran without you watching
  let lastQueueSig = '', lastPlan = null, lastLive = null, lastReason = '', lastQueue = null, lastSkills = null, lastTravel = null;
  let reroll = [];               // reroll advisor results
  const alerted = new Set();
  let killTrack = null;
  let warmTicks = 0, warmSig = null, lastSel = null, lastPark = { run: [], park: [], parked: [], unpark: [], bar: false };
  let dash = { t: 0, queue: {}, calib: {}, scrolls: null, quests: null, food: null };   // what the game's own Dashboard panel shows
  // 1.15: what actually happened vs what the Coach predicted, used to correct the model and for the reports
  let track = { tasks: [], walks: [] };      // finished tasks (predicted vs actual) and measured walks
  let offers = { list: [], seen: [] };       // every task option the game has offered (for reroll odds)
  let calib = { skill: {}, walk: null, sig: '' };
  let lastTravelRaw = null, nearUnlock = new Set(), prevOfferKeys = null, rerollEV = null, evJob = 0;

  // ---------- storage ----------
  let food = { all: {}, byMob: {} }, colSrc = {};   // colSrc: which monster a drop first came from
  let sess = null, mobStats = {}, log = [], col = {}, colCounts = {}, colRolls = {}, questsDone = {}, bank = { t: 0, items: {}, start: null, equipped: {} };   // col = collection items you own: { 'feeble goblin|copper_axe|1': 1 }
  const set = obj => { try { chrome.storage.local.set(obj); } catch (e) { /* ignore */ } };
  const store = {
    load: key => new Promise(res => { try { chrome.storage.local.get(key, r => res(r ? r[key] : undefined)); } catch (e) { res(undefined); } }),
    save: () => { set({ swCoach: cfg }); queueSync('cfg'); },
    saveSession: () => set({ swSession: sess, swMobs: mobStats }),
    saveLog: () => set({ swLog: log }),
    saveCol: () => { set({ swCol: col, swColCounts: colCounts, swColRolls: colRolls, swColSrc: colSrc, swColOff: colOff }); queueSync('col'); },
    saveQuests: () => { set({ swQuests: questsDone }); queueSync('quests'); },
    saveFood: () => set({ swFood: food }),
    saveBank: () => set({ swBank: bank }),
    saveDash: () => set({ swDash: dash }),
    saveTrack: () => set({ swTrack: track }),
    saveOffers: () => set({ swOffers: offers })
  };


  // ---------- 1.21: two computers ----------
  // (1) Chrome sync: settings, collection ticks and finished quests follow you to every computer signed into the same
  //     Chrome profile (chrome.storage.sync, ~100 KB). Window positions, sizes and per-queue picks stay per computer.
  // (2) Merge backup: kill/food counts, sessions, measured tasks/walks and task offers from another computer are ADDED
  //     to this one. Each computer remembers what it already merged from the other (swPeers), so merging the same or a
  //     newer backup again never counts anything twice.
  let devId = null, peers = {}, syncState = { ok: null, t: 0, err: '', dev: null }, syncTimer = null, syncCfgT = 0, applyingSync = false;
  const SYNC_SKIP = new Set(['v', 'pos', 'hudPos', 'collapsed', 'tab', 'statsTab', 'showSettings', 'textScale', 'hudScale', 'locks', 'sidecarShift', 'scrollHeld', 'syncOn', 'hudMode', 'size', 'secPerHp', 'lvSeen', 'unlocked', 'dropsTier', 'dropsMob', 'dropsMissing', 'bankQ']);
  let cfgSig = null;   // 2.1: only a change to a shared setting makes this device's settings the newest
  const SYNC_CHUNK = 7000;
  function queueSync(why) {
    if (applyingSync || !devId) return;
    if (why === 'cfg') { const sg = JSON.stringify(sharedCfg()); if (sg === cfgSig) return; cfgSig = sg; syncCfgT = Date.now(); set({ swSyncCfgT: syncCfgT }); }
    cst.dirty = true;
    if (cloudOn() || cfg.syncOn === false) return;   // the cloud repo replaces Chrome sync once it's connected
    clearTimeout(syncTimer); syncTimer = setTimeout(pushSync, 20000);   // at most one write per 20 s of changes (Chrome limits sync writes)
  }
  function syncPayload() {
    const shared = {}; for (const [k2, v] of Object.entries(cfg)) if (!SYNC_SKIP.has(k2)) shared[k2] = v;
    return { t: Date.now(), dev: devId, cfgT: syncCfgT, cfg: shared, col: Object.keys(col).filter(k2 => col[k2]), quests: questsDone };
  }
  function pushSync() {
    try {
      const txt2 = JSON.stringify(syncPayload()), parts = {}, n = Math.ceil(txt2.length / SYNC_CHUNK);
      if (txt2.length > 95000) { syncState.ok = false; syncState.err = 'Too much to sync (' + Math.round(txt2.length / 1000) + ' KB)'; return; }
      for (let i = 0; i < n; i++) parts['swSync' + i] = txt2.slice(i * SYNC_CHUNK, (i + 1) * SYNC_CHUNK);
      parts.swSyncN = n;
      chrome.storage.sync.set(parts, () => {
        const er = chrome.runtime.lastError;
        if (er) { syncState.ok = false; syncState.err = er.message || 'Chrome sync is not available'; return; }
        syncState.ok = true; syncState.t = Date.now(); syncState.err = '';
        const old = []; for (let i = n; i < n + 20; i++) old.push('swSync' + i); chrome.storage.sync.remove(old, () => void chrome.runtime.lastError);
      });
    } catch (e) { syncState.ok = false; syncState.err = String(e.message || e); }
  }
  function pullSync() {
    if (cfg.syncOn === false || cloudOn()) return;
    try {
      chrome.storage.sync.get(null, all => {
        if (chrome.runtime.lastError) { syncState.ok = false; syncState.err = chrome.runtime.lastError.message; return; }
        syncState.ok = true;
        const n = all && all.swSyncN; if (!n) { queueSync(); return; }   // nothing synced yet: share this computer's
        let r; try { r = JSON.parse(Array.from({ length: n }, (_, i) => all['swSync' + i] || '').join('')); } catch (e) { return; }
        if (!r || r.dev === devId) return;
        syncState.dev = r.dev; syncState.t = r.t;
        applyingSync = true; let changed = false, need = false;
        try {
          if (r.cfgT > syncCfgT && r.cfg) { cfg = { ...cfg, ...r.cfg }; syncCfgT = r.cfgT; set({ swCoach: cfg, swSyncCfgT: syncCfgT }); changed = true; }
          else if (syncCfgT > (r.cfgT || 0)) need = true;
          const rc = new Set(r.col || []); let addC = 0;
          for (const k2 of rc) if (!col[k2] && !colOff[k2]) { colOn(k2); addC++; }
          if (addC) { set({ swCol: col }); changed = true; }
          if (Object.keys(col).some(k2 => col[k2] && !rc.has(k2))) need = true;
          let addQ = 0;
          for (const [k2, v] of Object.entries(r.quests || {})) if (!questsDone[k2]) { questsDone[k2] = v; addQ++; }
          if (addQ) { set({ swQuests: questsDone }); changed = true; }
          if (Object.keys(questsDone).some(k2 => !(r.quests || {})[k2])) need = true;
        } finally { applyingSync = false; }
        if (changed) { lastQueueSig = ''; try { tick(); } catch (e) { /* ignore */ } }
        if (need) queueSync();
      });
    } catch (e) { syncState.ok = false; syncState.err = String(e.message || e); }
  }
  // numbers inside nested objects: a + sign × b (used for kill / food counts)
  function addTree(a, b, sign) {
    for (const [k2, v] of Object.entries(b || {})) {
      if (typeof v === 'number') { a[k2] = Math.max(0, (typeof a[k2] === 'number' ? a[k2] : 0) + sign * v); }
      else if (v && typeof v === 'object' && !Array.isArray(v)) { if (!a[k2] || typeof a[k2] !== 'object') a[k2] = {}; addTree(a[k2], v, sign); }
      else if (sign > 0 && a[k2] === undefined) a[k2] = v;
    }
    return a;
  }
  // ---------- 2.1: cloud sharing (your own private GitHub repo) ----------
  // Every device writes ONE file, devices/<device id>.json, and reads the others'. Nobody writes anyone else's file, so
  // nothing gets overwritten; counts go through mergeBackup(), which replaces a device's earlier numbers with its newest
  // ones, so nothing is counted twice. The key stays in this browser: it is never in backups, settings sync or the files.
  let cloud = { repo: '', token: '', name: '', joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 };
  const cst = { busy: false, err: '', ok: null, next: 0, dirty: false, form: {}, got: '' };
  const cloudOn = () => !!(cloud.repo && cloud.token);
  const saveCloud = () => set({ swCloud: cloud });
  const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
  const DEV_RE = /^[A-Za-z0-9_-]{4,40}$/;
  function hashStr(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  const b64 = s => { const u = new TextEncoder().encode(s); let o = ''; for (let i = 0; i < u.length; i += 8192) o += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(o); };
  function cloudCall(method, path, body, cred) {
    const c = cred || cloud;
    return new Promise(res => {
      let done = false; const fin = r => { if (!done) { done = true; res(r || { status: 0, err: 'no answer' }); } };
      setTimeout(() => fin({ status: 0, err: 'timed out' }), 45000);
      try { chrome.runtime.sendMessage({ type: 'swc-cloud', repo: c.repo, token: c.token, method, path, body }, r => { void (chrome.runtime && chrome.runtime.lastError); fin(r); }); } catch (e) { fin({ status: 0, err: String(e.message || e) }); }
    });
  }
  function cloudErr(r, what) {
    const s = r.status;
    if (s === 401) return 'GitHub says the key is wrong or has expired. Make a new one and connect again.';
    if (s === 403) return 'GitHub refused. Check that the key has "Contents: Read and write" for this repo.';
    if (s === 404) return "GitHub can't find that repo with this key. Check the name and that the key covers it.";
    if (s === 0) return `Couldn't reach GitHub (${r.err || 'offline'}).`;
    return `GitHub error ${s} while ${what}.`;
  }
  function sharedCfg() { const o = {}; for (const k2 of Object.keys(cfg).sort()) if (!SYNC_SKIP.has(k2) && k2 !== 'phoneHook') o[k2] = cfg[k2]; return o; }
  function cloudPayload() {
    const mine = l => (l || []).filter(x => !x._d);
    const { items, equipped, eqKnown, eqT, t, unknownQty } = bank;
    return { app: 'scapewatch-coach', cloud: 1, ver: chrome.runtime.getManifest().version, swDev: devId, name: cloud.name, t: Date.now(),
      swOwn: ownCounts(), swLog: mine(log), swTrack: { tasks: mine(track.tasks), walks: mine(track.walks) }, swOffers: { list: mine(offers.list).slice(-1200) }, swTips: mine(tipLog),
      swCol: col, swColOff: colOff, swColCounts: colCounts, swColRolls: colRolls, swColSrc: colSrc, swQuests: questsDone, swOwned: owned,
      swBank: { items, equipped, eqKnown, eqT, t, unknownQty }, cfgT: syncCfgT, cfg: sharedCfg() };
  }
  function applyPeer(d) {
    if (!d || d.app !== 'scapewatch-coach' || !d.cloud || !DEV_RE.test(d.swDev || '') || d.swDev === devId) return [];
    applyingSync = true;
    try {
      const rep2 = mergeBackup(d);
      if (d.cfg && typeof d.cfg === 'object' && d.cfgT > syncCfgT) {
        for (const [k2, v] of Object.entries(d.cfg)) if (k2 in DEFAULTS && !SYNC_SKIP.has(k2) && k2 !== 'phoneHook') cfg[k2] = v;
        syncCfgT = d.cfgT; cfgSig = JSON.stringify(sharedCfg()); set({ swCoach: cfg, swSyncCfgT: syncCfgT }); rep2.push('settings');
      }
      cloud.devs[d.swDev] = { name: String(d.name || 'Device').slice(0, 40), t: d.t || 0, ver: String(d.ver || '').slice(0, 20) };
      return rep2;
    } finally { applyingSync = false; }
  }
  async function cloudSync(force) {
    if (!cloudOn() || cst.busy || !DATA || !sess) return;
    cst.busy = true; if (force) render(true);
    try {
      const L = await cloudCall('GET', 'devices');
      let files = [];
      if (L.status === 200 && Array.isArray(L.json)) files = L.json.filter(f => f && /\.json$/.test(f.name));
      else if (L.status !== 404) throw new Error(cloudErr(L, 'reading'));
      if (!cloud.joined && files.some(f => f.name !== devId + '.json')) syncCfgT = 0;   // joining: the other device's settings win
      let news = [];
      for (const f of files) {
        const id = f.name.replace(/\.json$/, ''); if (id === devId || cloud.seen[id] === f.sha || !DEV_RE.test(id)) continue;
        const r = await cloudCall('GET', 'devices/' + f.name);
        if (r.status !== 200) throw new Error(cloudErr(r, 'reading'));
        if (!r.json || r.json.swDev !== id) continue;   // not a Coach file, or one that isn't what its name says
        news = news.concat(applyPeer(r.json)); cloud.seen[id] = f.sha; saveCloud();
      }
      cloud.lastPull = Date.now();
      if (news.length) { cst.got = news.join(', '); lastQueueSig = ''; }
      const me = files.find(f => f.name === devId + '.json');
      const p = cloudPayload(), sig = hashStr(JSON.stringify({ ...p, t: 0 }));
      const due = force || cst.dirty || !me || Date.now() - cloud.lastPush > (MOBILE ? 4 : 20) * 60e3;
      if (due && (sig !== cloud.sig || !me)) {
        cst.dirty = false;
        const put = sha => cloudCall('PUT', 'devices/' + devId + '.json', { message: `${cloud.name || 'device'} ${new Date().toISOString().slice(0, 16)}`, content: b64(JSON.stringify(p)), ...(sha ? { sha } : {}) });
        let w = await put(me && me.sha);
        if (w.status === 409 || w.status === 422) {   // someone wrote to the repo in between: read our file's id again and retry once
          const L2 = await cloudCall('GET', 'devices'); const m2 = Array.isArray(L2.json) && L2.json.find(f => f.name === devId + '.json');
          w = await put(m2 && m2.sha);
        }
        if (w.status !== 200 && w.status !== 201) { cst.dirty = true; throw new Error(cloudErr(w, 'saving')); }
        cloud.sig = sig; cloud.lastPush = Date.now();
      }
      cloud.joined = true; cst.ok = true; cst.err = ''; cst.next = Date.now() + (MOBILE ? 2 : 5) * 60e3; saveCloud();
    } catch (e) { cst.ok = false; cst.err = String(e.message || e); cst.next = Date.now() + 10 * 60e3; }
    cst.busy = false;
    if (lastQueueSig === '') { try { tick(); } catch (e) { /* ignore */ } }
    if (force || ['log', 'tips'].includes(cfg.tab)) render();
  }
  // 2.5.1: phones often won't paste into a password box, so the key box is a plain one with dots, plus Paste buttons.
  const keyIn = t => { const c = String(t || '').replace(/[\s\u200b-\u200d\u2060\ufeff]+/g, ''); return (c.match(/(?:github_pat_|ghp_)[A-Za-z0-9_]{20,}/) || [c])[0]; };
  async function pasteInto(id) {
    const what = id === 'clTok' ? 'key' : 'repo name'; let t = '';
    try { t = await navigator.clipboard.readText(); } catch (e) { /* not allowed, or an older browser: ask below */ }
    if (!String(t || '').trim()) t = window.prompt(`Paste the ${what} here:`) || '';   // the browser's own box, where pasting always works
    if (!t.trim()) { flash('Nothing pasted.'); return; }
    if (id === 'clTok') {
      const key = keyIn(t);
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(key)) { flash("What you copied isn't a GitHub key (it starts with github_pat_). Copy the key and tap Paste again."); return; }
      cst.form.token = key;
    } else {
      const m = t.trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, '');
      if (!REPO_RE.test(m)) { flash("What you copied isn't a repo name like yourname/reponame."); return; }
      cst.form.repo = m;
    }
    const el = $(id); if (el) el.value = id === 'clTok' ? cst.form.token : cst.form.repo;
    flash(id === 'clTok' ? `Key pasted (${cst.form.token.length} characters). Now tap Connect.` : 'Repo pasted.');
  }
  async function cloudConnect() {
    const f = cst.form, repo = String(f.repo ?? cloud.repo).trim().replace(/^https?:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, ''), token = keyIn(f.token || cloud.token || '');
    if (!REPO_RE.test(repo)) { flash('Type the repo as yourname/reponame.'); return; }
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) { flash("That doesn't look like a GitHub key (it starts with github_pat_)."); return; }
    flash('Checking with GitHub…');
    const r = await cloudCall('GET', '', null, { repo, token });
    if (r.status !== 200 || !r.json) { cst.err = cloudErr(r, 'checking'); cst.ok = false; render(true); return; }
    if (r.json.private !== true) { cst.err = 'That repo is public. Use a private one, so your data stays yours.'; cst.ok = false; render(true); return; }
    const same = cloud.repo === repo;
    cloud = { ...cloud, repo, token, name: String(f.name || cloud.name || (MOBILE ? 'Phone' : 'Computer')).slice(0, 40), ...(same ? {} : { joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 }) };
    cst.form = {}; cst.err = ''; saveCloud();
    await cloudSync(true);
    flash(cst.ok ? 'Connected. This device now shares what it learns.' : cst.err);
  }
  const ago = t => (!t ? 'never' : Date.now() - t < 90e3 ? 'just now' : dur((Date.now() - t) / 1000) + ' ago');
  function cloudHtml() {
    const inp = (id, ph, v, type) => `<input class="cin" id="${id}" type="${type || 'text'}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${ph}" value="${esc(v)}">`;
    const err = cst.err ? `<div class="status todo" style="font-weight:500">${esc(cst.err)}</div>` : '';
    if (!cloudOn()) return `<div class="sec">Share between your devices</div>
      <div class="m">Each device saves what it learns to a private GitHub repo of yours and reads what the others saved. Do this once per device, starting with the computer that has your best settings.</div>${err}
      <div class="m" style="margin-top:8px"><b>1.</b> <a class="lnk" target="_blank" rel="noopener noreferrer" href="https://github.com/new?name=scapewatch-coach-data&visibility=private">Make the repo</a> and set it to Private (first device only).</div>
      <div class="m"><b>2.</b> <a class="lnk" target="_blank" rel="noopener noreferrer" href="https://github.com/settings/personal-access-tokens/new?name=Scapewatch%20Coach&contents=write">Make a key</a>. Choose "Only select repositories", pick that repo, and give it Contents: Read and write.</div>
      <div class="m"><b>3.</b> Paste both here.</div>
      <div class="cprow">${inp('clRepo', 'yourname/scapewatch-coach-data', cst.form.repo ?? '')}<button class="btn" data-paste="clRepo">Paste</button></div><div class="cprow">${inp('clTok', 'key (github_pat_…)', cst.form.token ?? '')}<button class="btn" data-paste="clTok">Paste</button></div>${inp('clName', MOBILE ? 'Phone' : 'name for this device, e.g. Home PC', cst.form.name ?? '')}
      <div style="margin-top:6px"><button class="btn" id="clGo">Connect</button></div>`;
    const devs = Object.entries(cloud.devs).sort((a, b) => b[1].t - a[1].t);
    return `<div class="sec">Share between your devices</div>${err}
      <div class="m">${cst.busy ? 'Syncing…' : cst.ok === false ? 'Not syncing right now. It tries again by itself.' : 'On.'} Saved ${ago(cloud.lastPush)}, checked the others ${ago(cloud.lastPull)}.${cst.got ? ` Last new data: ${esc(cst.got)}.` : ''}</div>
      <table>${`<tr><td><b>${esc(cloud.name)}</b> (this device)</td><td>${ago(cloud.lastPush)}</td></tr>` + devs.map(([, d]) => `<tr><td>${esc(d.name)}</td><td>${ago(d.t)}</td></tr>`).join('')}</table>
      ${devs.length ? '' : '<div class="m">No other device yet. Connect the next one with the same repo and a key.</div>'}
      <div style="display:flex;gap:6px;margin-top:6px"><button class="btn" id="clNow">Sync now</button><button class="btn" id="clOff">Disconnect this device</button></div>
      <div class="m" style="margin-top:4px">Repo: ${esc(cloud.repo)}. The key is stored only in this browser${MOBILE ? ", in the game page's storage" : ''}.</div>`;
  }

  // ---------- 2.2: automatic updates (the background page does the work, this only shows it) ----------
  let up = null, upNew = '';
  const PHONE = /-phone$/.test(chrome.runtime.getManifest().version);
  function askUpdates(check) { if (PHONE) return; try { chrome.runtime.sendMessage({ type: 'swc-upstate', check }, r => { void (chrome.runtime && chrome.runtime.lastError); up = r || null; if (check) flash(upNew ? 'Version ' + upNew + ' is ready. Refresh the game (F5) to use it.' : 'You have the newest version.'); if (cfg.tab === 'log') render(true); }); } catch (e) { /* ignore */ } }
  function askUpdates2() { if (PHONE) return; try { chrome.runtime.sendMessage({ type: 'swc-upstate', check: 1 }, r => { void (chrome.runtime && chrome.runtime.lastError); up = r || up; }); } catch (e) { /* ignore */ } }
  function updatesHtml() {
    const v = chrome.runtime.getManifest().version, f = (up && up.feed) || {};
    if (PHONE) return `<div class="sec">Updates</div><div class="m">Version ${esc(v.replace('-phone', ''))}. The bookmark always loads the newest phone version.</div>`;
    if (!up) return `<div class="sec">Updates</div><div class="m">Version ${esc(v)}.</div>`;
    let h = `<div class="sec">Updates</div><div class="m">Version ${esc(v)}. ${up.on ? 'New versions install themselves when you refresh the game.' : ''}</div>`;
    if (!up.on) h += '<div class="status todo" style="font-weight:500">Automatic updates are off. Open chrome://extensions, press Details on Scapewatch Coach, turn on "Allow User Scripts", then refresh the game.</div>';
    if (upNew) h += `<div class="m"><b>Version ${esc(upNew)} is ready.</b> Refresh the game (F5) to use it.</div>`;
    if (f.install) h += '<div class="m">The next version needs one more manual install.</div>';
    if (up.bad) h += `<div class="m">Version ${esc(up.bad)} didn't start here, so the last working one is running.</div>`;
    if (f.err) h += `<div class="m">Last check didn't work: ${esc(f.err)}. It tries again by itself.</div>`;
    return h + (up.on ? '<button class="btn" id="upNow" style="margin-top:4px">Check now</button>' : '');
  }

  // ---------- 2.1: items you've ever owned (read from the bank and worn gear) ----------
  let owned = {}, colOff = {}, tipLog = [];
  const colOn = key => { col[key] = Math.max(Date.now(), (colOff[key] || 0) + 1); };
  const colDrop = key => { delete col[key]; colOff[key] = Date.now(); };
  function mergeCol(rc, ro) {   // newest say-so wins, so un-ticking on one device sticks on the others
    let n = 0;
    for (const [k2, v] of Object.entries(rc || {})) { const on = Number(v) || 1; if (v && on > (colOff[k2] || 0)) { if (!col[k2]) n++; if (!(col[k2] >= on)) col[k2] = on; } }
    for (const [k2, v] of Object.entries(ro || {})) { if (v >= (col[k2] || 0)) delete col[k2]; if (!(colOff[k2] >= v)) colOff[k2] = v; }
    return n;
  }
  function isCommon(id) {
    if (!DATA.common) { const s = DATA.common = new Set(); for (const a of Object.values(DATA.act)) for (const x of a.list) { [x.id, x.out, x.input, ...(x.mats || []).map(m => m.id)].forEach(i => i && s.add(i)); } }
    return DATA.common.has(id) || !!DATA.food[id] || /_potion|_arrow$|_missile$|^gold$|^bloodcoins$|^treasure_|^raw_/.test(id);
  }
  function noteOwned() {
    let n = 0; const now = Math.floor(Date.now() / 1000);
    for (const id of [...Object.keys(bank.items || {}), ...Object.values(bank.equipped || {})]) if (id && !owned[id] && !isCommon(id)) { owned[id] = now; n++; }
    if (n) { set({ swOwned: owned }); cst.dirty = true; }
    return n;
  }
  function tickFromOwned() {   // owning a monster's unique drop checks it off, unless you or the game's log said no
    const names = [];
    for (const m of Object.values(DATA.mob)) for (const d of m.drops || []) if (owned[d.id] && !col[d.key] && !colOff[d.key]) { colOn(d.key); names.push(d.name); }
    if (names.length) { store.saveCol(); lastQueueSig = ''; flash(`Bank: checked off ${names.length === 1 ? names[0] : names.length + ' drops you own'}`); }
  }
  const cloneJ = x => JSON.parse(JSON.stringify(x || {}));
  // this computer's own counts = everything minus what was merged in from other computers
  // 2.7: lucky kills pay about double, so each monster keeps them in its own .lk pile and the normal numbers stay normal.
  const allKills = m => (m ? (m.kills || 0) + ((m.lk && m.lk.kills) || 0) : 0);
  // Once per device: take the lucky Slay tasks this device logged earlier out of the normal numbers. Only this device's own
  // tasks (no _d) and never more than it counted itself; the other devices do their own and send the result along.
  function splitLucky() {
    if (track.lkSplit) return;
    track.lkSplit = 1; const own = ownCounts().mobs;
    for (const r of track.tasks) {
      if (r.v !== 'kill' || !r.lk || r._d) continue;
      const key = String(r.w || '').toLowerCase(), m = mobStats[key], o = own[key]; if (!m || !o) continue;
      const tot = (o.slay || 0) + (o.combat || 0), n = Math.min(r.n, o.kills || 0), sec = Math.min(r.act, o.secs || 0), f = tot > 0 ? Math.min(1, r.xp / tot) : 0;
      if (!(n > 0)) continue;
      const L = m.lk || (m.lk = { kills: 0, secs: 0, slay: 0, combat: 0 }), mv = { kills: n, secs: sec, slay: (o.slay || 0) * f, combat: (o.combat || 0) * f };
      for (const [k2, v] of Object.entries(mv)) { m[k2] = Math.max(0, (m[k2] || 0) - v); o[k2] = Math.max(0, (o[k2] || 0) - v); L[k2] = (L[k2] || 0) + v; }
    }
    set({ swMobs: mobStats }); store.saveTrack(); cst.dirty = true;   // not saveSession(): the session isn't loaded yet
  }
  function ownCounts() {
    const mobs = cloneJ(mobStats), fd = cloneJ(food);
    const rt = cloneJ({ endBank: (track.route || {}).endBank || {}, procBank: (track.route || {}).procBank || {}, sc: (track.route || {}).sc || {} });
    for (const p of Object.values(peers)) { addTree(mobs, p.mobs, -1); addTree(fd, p.food, -1); addTree(rt, p.route, -1); }
    for (const [k2, m] of Object.entries(mobs)) if (!allKills(m)) delete mobs[k2];
    return { mobs, food: fd, route: rt };
  }
  function mergeList(mine, theirs, key, cap, newestFirst, from) {
    const seen = new Set(mine.map(key)), out = mine.slice(); let added = 0;   // from = the device these came from (2.1), so they aren't sent on as our own
    for (const x of theirs || []) { const k2 = key(x); if (!seen.has(k2)) { seen.add(k2); out.push(from && !x._d ? { ...x, _d: from } : x); added++; } }
    out.sort((a, b) => newestFirst ? (b.t || b.start || 0) - (a.t || a.start || 0) : (a.t || 0) - (b.t || 0));
    return { list: newestFirst ? out.slice(0, cap) : out.slice(-cap), added };
  }
  function mergeBackup(d) {
    const from = d.swDev || ('file-' + (d.saved || '')), rep2 = [];
    if (from === devId) throw new Error('that backup is from this computer');
    // counts: replace what we merged from that computer last time with its newest own counts
    const theirs = d.swOwn || { mobs: d.swMobs || {}, food: d.swFood || {} };
    const old = peers[from] || { mobs: {}, food: {} };
    track.route = track.route || { endBank: { y: 0, n: 0 }, procBank: { y: 0, n: 0 }, log: [] };
    addTree(mobStats, old.mobs, -1); addTree(food, old.food, -1); addTree(track.route, old.route, -1);
    addTree(mobStats, theirs.mobs, 1); addTree(food, theirs.food, 1); addTree(track.route, theirs.route, 1);
    for (const [k2, m] of Object.entries(mobStats)) if (!allKills(m)) delete mobStats[k2];
    peers[from] = { mobs: cloneJ(theirs.mobs), food: cloneJ(theirs.food), route: cloneJ(theirs.route), t: Date.now(), saved: d.saved || null };
    const kills = sum(Object.values(theirs.mobs || {}).map(m => m.kills || 0)) - sum(Object.values(old.mobs || {}).map(m => m.kills || 0));
    if (kills) rep2.push(`${kills > 0 ? '+' : ''}${kills} kills`);
    // lists: add what this computer doesn't have yet
    const L = mergeList(log, d.swLog, e => String(e.start), 60, true, from); log = L.list; if (L.added) rep2.push(`${L.added} sessions`);
    const tr = d.swTrack || {}; track.tasks = track.tasks || []; track.walks = track.walks || [];
    const T1 = mergeList(track.tasks, tr.tasks, x => x.t + '|' + x.s + '|' + x.n, 600, true, from); track.tasks = T1.list; if (T1.added) rep2.push(`${T1.added} measured tasks`);
    const T2 = mergeList(track.walks, tr.walks, x => x.t + '|' + x.raw, 200, true, from); track.walks = T2.list;
    const TL = mergeList(tipLog, d.swTips, x => x.t + '|' + x.k, 400, true, from); tipLog = TL.list; set({ swTips: tipLog });
    let no = 0; for (const [k2, v] of Object.entries(d.swOwned || {})) { if (!owned[k2]) no++; if (!(owned[k2] <= v)) owned[k2] = v; } if (no) { rep2.push(`${no} unlocked items`); set({ swOwned: owned }); }
    const O = mergeList(offers.list, (d.swOffers || {}).list, x => x.t + '|' + x.v + '|' + x.w + '|' + x.n, 3000, false, from); offers.list = O.list; if (O.added) rep2.push(`${O.added} task offers`);
    // collection, quests: union; counts the game showed: the higher one
    const nc = mergeCol(d.swCol, d.swColOff); if (nc) rep2.push(`${nc} collection items`);
    for (const [k2, v] of Object.entries(d.swColCounts || {})) colCounts[k2] = colCounts[k2] && typeof colCounts[k2] === 'object' && typeof v === 'object' ? (sum(Object.values(v)) > sum(Object.values(colCounts[k2])) ? v : colCounts[k2]) : (colCounts[k2] === undefined ? v : (typeof v === 'number' && v > colCounts[k2] ? v : colCounts[k2]));
    for (const [k2, v] of Object.entries(d.swColRolls || {})) if (!(colRolls[k2] >= v)) colRolls[k2] = v;
    for (const [k2, v] of Object.entries(d.swColSrc || {})) if (!colSrc[k2]) colSrc[k2] = v;
    let nq = 0; for (const [k2, v] of Object.entries(d.swQuests || {})) if (!questsDone[k2]) { questsDone[k2] = v; nq++; } if (nq) rep2.push(`${nq} finished quests`);
    // bank / Dashboard readings: whichever is newer
    if (d.swBank && (d.swBank.t || 0) > (bank.t || 0)) { bank = { ...d.swBank, start: bank.start || null }; rep2.push('newer bank reading'); }
    if (d.swDash && (d.swDash.t || 0) > (dash.t || 0)) dash = { ...dash, ...d.swDash };
    computeCalib();
    set({ swPeers: peers, swDash: dash }); store.saveSession(); store.saveLog(); store.saveCol(); store.saveBank(); store.saveQuests(); store.saveFood(); store.saveTrack(); store.saveOffers();
    return rep2;
  }

  // ---------- game data (public static files the game itself loads) ----------
  const inputOf = x => { // processing input item id, if the data file says it
    const v = x.input || x.inputs || x.materials;
    if (!v) return null;
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v[0] && (v[0].itemId || v[0].id || v[0]) || null;
    return v.itemId || v.id || null;
  };
  // equipment: slot, tier and a simple stat total (higher tier first, stats break ties)
  function gearInfo(it) {
    const eq = it.equipment && typeof it.equipment === 'object' ? it.equipment : null;
    const slot = it.slot || (eq && eq.slot) || (it.stats && it.stats.slot);
    if (!slot || typeof slot !== 'string') return null;
    const nm = String(it.name || '');
    let tier = typeof it.tier === 'number' ? it.tier : Number((nm.match(/\[T(\d+)\]/) || [])[1]);
    if (/\[God\]/.test(nm) || it.tierLabel === 'God') tier = 12; else if (/\[Chaos\]/.test(nm) || /^C/.test(it.tierLabel || '')) tier = Math.max(tier || 0, 11);
    let score = 0;
    const add = o => { if (!o || typeof o !== 'object') return; for (const [k2, v] of Object.entries(o)) if (typeof v === 'number' && !/speed|tier|level|req|value|price|weight/i.test(k2)) score += v; };
    add(it.stats); add(it.bonuses); add(eq && eq.stats); add(eq && eq.bonuses);
    // 2.5: real attack and strength per style, so gear is compared for the style you fight with
    const S = { ...(eq && eq.stats), ...(eq && eq.bonuses), ...it.stats, ...it.bonuses, ...it }, n = k2 => (typeof S[k2] === 'number' ? S[k2] : 0);
    const st = { stab: n('stabAttack'), slash: n('slashAttack'), crush: n('crushAttack'), range: n('rangeAttack'), magic: n('magicAttack'), melee_s: n('meleeStrength'), range_s: n('rangeStrength'), magic_s: n('magicStrength'),
      def: n('stabDefense') + n('slashDefense') + n('crushDefense') + n('rangeDefense') + n('magicDefense') + 5 * n('dodge') };
    const lab = (nm.match(/\[(T\d+|Chaos|God)\]/) || [])[1] || 'T' + (Number.isFinite(tier) ? tier : 0);   // what the game calls it (a [T5] necklace has tier 4 inside)
    return { slot, tier: Number.isFinite(tier) ? tier : 0, lab, score, style: it.attackStyle || (eq && eq.attackStyle) || null, st, speed: n('attackSpeed') || 3, two: !!it.twoHanded,
      only: it.meleeOnly ? ['stab', 'slash', 'crush'] : Array.isArray(it.allowedStyles) && slot === 'ammo' ? it.allowedStyles : null, sp: it.special ? it.special.id : null, need: it.special && (it.special.requiresStyle || []).length ? it.special.requiresStyle : null, keep: !!(it.vampiricHeal || (it.passives && it.passives.length)) };
  }
  const PAIR = { cook: 'fish', smith: 'mine', craft: 'forage', imbue: 'invoke', brew: 'farm' };
  const GATHER = Object.values(PAIR);
  // every material an activity uses, as [{id, qty}] (the data files aren't consistent about the shape)
  const parseMats = x => {
    const v = x.inputs || x.materials || x.input || x.ingredients; if (!v) return [];
    const arr = Array.isArray(v) ? v : typeof v === 'object' && !v.itemId && !v.id ? Object.entries(v).map(([id, q]) => ({ id, qty: typeof q === 'number' ? q : 1 })) : [v];
    return arr.map(m => (typeof m === 'string' ? { id: m, qty: 1 } : m && { id: m.itemId || m.id, qty: m.quantity || m.qty || m.amount || m.count || 1 })).filter(m => m && m.id);
  };
  const outOf = x => { const o = x.output || x.outputs || x.product; if (typeof o === 'string') return o; if (Array.isArray(o)) return o[0] && (o[0].itemId || o[0].id || o[0]); return (o && (o.itemId || o.id)) || x.outputItemId || x.itemId || x.activityId || null; };
  const normAct = t => String(t || '').replace(/^(\[[^\]]*\]\s*)+/, '').trim().toLowerCase();
  const mobDef = mt => { const d = { stab: mt.stabDefense, slash: mt.slashDefense, crush: mt.crushDefense, range: mt.rangeDefense, magic: mt.magicDefense }; return Object.values(d).every(v => typeof v === 'number') ? d : null; };
  async function loadData() {
    const get = f => fetch('/shared/data/' + f, { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : null)).catch(() => null);
    const [mobs, nodes, items, raidsJ, ...acts] = await Promise.all([get('mobs.json'), get('nodes.json'), get('items.json'), get('raids.json'), ...SKILLS.map(s => get('activities/' + s + '.json'))]);
    const itemName = {}, gear = {}, foodInfo = {};
    if (items) {
      const list = Array.isArray(items) ? items : Array.isArray(items.items) ? items.items : Object.entries(items.items || items).map(([id, v]) => (v && typeof v === 'object' ? { id, ...v } : null)).filter(Boolean);
      list.forEach(it => { if (it && it.id) itemName[it.id] = String(it.name || it.id).replace(/^(\[[^\]]*\]\s*)+/, ''); });
      list.forEach(it => { try { const g = gearInfo(it); if (g) gear[it.id] = g; } catch (e) { /* skip odd items */ } });
      list.forEach(it => {
        if (!it || !it.id) return;
        const fo = it.food && typeof it.food === 'object' ? it.food : it.consumable && typeof it.consumable === 'object' ? it.consumable : {};
        const heal = [it.healHP, it.heal, it.heals, it.healAmount, it.healing, it.hp, fo.heal, fo.heals, fo.amount].find(v => typeof v === 'number' && v > 0);
        if (heal || /^food$/i.test(it.type || '') || /^food$/i.test(it.category || '')) foodInfo[it.id] = { kind: 'food', heal: heal || null };
        else if (/^potion$/i.test(it.type || '')) foodInfo[it.id] = { kind: 'potion', heal: null };
      });
    }
    const prettify = id => id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const act = {};
    acts.forEach((a, i) => {
      const s = SKILLS[i]; act[s] = { type: a && a.type, list: [] };
      if (a && a.activities) act[s].list = a.activities.map(x => ({ id: x.activityId, name: x.name, n: normAct(x.name), tier: x.tier, req: x.levelRequired, xp: x.successXP, fail: x.failXP || 0, input: inputOf(x), mats: parseMats(x), out: outOf(x) }));
    });
    const nodeName = {};
    if (nodes && nodes.nodes) (Array.isArray(nodes.nodes) ? nodes.nodes : Object.values(nodes.nodes)).forEach(n => { nodeName[n.id] = n.name; });
    const mob = {};
    if (mobs) {
      const types = mobs.mobTypes || {};
      const encs = Array.isArray(mobs.encounters) ? mobs.encounters : Object.values(mobs.encounters || {});
      for (const e of encs) {
        const mt = types[(e.mobs && e.mobs[0] && e.mobs[0].mobType) || e.taskId] || {};
        const rare = (e.rareDrops || []).map(d => 1 / (d.oneInChance || 1e9)).sort((a, b) => a - b);  // rarest first
        const drops = (e.rareDrops || []).map(d => ({ id: d.itemId, name: itemName[d.itemId] || prettify(d.itemId || '?'), qty: d.quantity || 1, p: 1 / (d.oneInChance || 1e9), one: d.oneInChance,
          key: (e.name || '').toLowerCase() + '|' + d.itemId + '|' + (d.quantity || 1) }));
        mob[(e.name || '').toLowerCase()] = { name: e.name, life: mt.life || 20, slay: mt.slayXPOnKill || Math.floor((mt.life || 20) / 2), spirit: typeof mt.spiritXPOnKill === 'number' ? mt.spiritXPOnKill : Math.floor((mt.life || 20) / 2), node: nodeName[e.nodeId] || e.name, rare, drops, slayReq: e.slayRequired || 1, def: mobDef(mt) };
      }
      for (const mt of Object.values(types)) if (!mob[mt.name.toLowerCase()]) mob[mt.name.toLowerCase()] = { life: mt.life, slay: mt.slayXPOnKill || 0, node: mt.name, rare: [], drops: [] };
    }
    // drops several monsters share (e.g. Feeble Gem): the game ticks them off for all of them at once
    const share = {};
    Object.values(mob).forEach(m => (m.drops || []).forEach(d => { const sk = d.id + '|' + d.qty; (share[sk] = share[sk] || []).push(d); }));
    Object.values(share).forEach(list => list.forEach(d => { d.sk = d.id + '|' + d.qty; d.shared = list.length; d.siblings = list; }));
    // 1.9.3: only UNIQUE drops are tracked - items no other monster drops. Shared drops (Feeble Gem, Chaos Gem) and
    // common material stacks (Tin Ore x100, Raw Perch x50...) are kept in allDrops only, to line up with the game's log.
    const dropBy = {};
    Object.values(mob).forEach(m => new Set((m.drops || []).map(d => d.id)).forEach(id => { dropBy[id] = (dropBy[id] || 0) + 1; }));
    Object.values(mob).forEach(m => {
      m.allDrops = m.drops || [];
      m.drops = m.allDrops.filter(d => dropBy[d.id] === 1 && d.qty === 1);
      m.drops.forEach(d => { d.unique = true; });
      m.rare = m.drops.map(d => d.p).sort((a, b) => a - b);
    });
    // processing inputs: use the data's own input, otherwise the matching gather product (same position in the paired list)
    for (const [proc, gath] of Object.entries(PAIR)) {
      const P_ = act[proc] && act[proc].list, G = act[gath] && act[gath].list;
      if (!P_ || !G) continue;
      P_.forEach((a, i) => { if (!a.input || a.input === 'scrap_loot') a.input = G.length === P_.length ? G[i].id : (G.find(g => g.tier === a.tier) || {}).id; });
    }
    // cooked fish are the game's food and brewed potions are its potions, even if items.json doesn't say so
    ((act.cook && act.cook.list) || []).forEach(a => { if (a.id && !foodInfo[a.id]) foodInfo[a.id] = { kind: 'food', heal: null }; });
    ((act.brew && act.brew.list) || []).forEach(a => { if (a.id && !foodInfo[a.id]) foodInfo[a.id] = { kind: 'potion', heal: null }; });
    for (const id of Object.keys(foodInfo)) { if (/^unf_/.test(id)) delete foodInfo[id]; else if (/potion/.test(id)) foodInfo[id].kind = 'potion'; }
    for (const proc of Object.keys(PAIR)) ((act[proc] && act[proc].list) || []).forEach(a => { a.inQty = ((a.mats || []).find(m => m.id === a.input) || {}).qty || 1; });
    // recipes (gear and everything else made in a skill), by the item they make
    const recipe = {};
    for (const [s2, A] of Object.entries(act)) for (const a of A.list) { const out = a.out || a.id; if (out && a.mats && a.mats.length && !recipe[out]) recipe[out] = { s: s2, req: a.req || 1, mats: a.mats, name: a.name }; }
    // the game's own XP table, if it publishes one (only used by the Data check)
    let xpTable = null;
    for (const f of ['xp-table.json', 'xp_table.json', 'xpTable.json']) {
      const t = await get(f); if (!t) continue;
      const arr = Array.isArray(t) ? t : Array.isArray(t.table) ? t.table : Array.isArray(t.levels) ? t.levels : Array.isArray(t.xp) ? t.xp : null;
      if (arr && arr.length > 50) { xpTable = arr.map(v => (typeof v === 'number' ? v : v && (v.xp || v.totalXP || v.total))); break; }
    }
    const raids = Object.values((raidsJ && raidsJ.raids) || {}).filter(r => r && r.dropTable && (r.dropTable.rare || []).length)
      .map(r => ({ id: r.id, name: r.name, tier: r.tier, req: r.slayLevelRequired || 1, rare: r.dropTable.rare.map(d => ({ id: d.itemId, name: itemName[d.itemId] || prettify(d.itemId), p: 1 / (d.oneInChance || 100) })) }));
    return { act, mob, raids, itemName, prettify, gear, food: foodInfo, recipe, xpTable };
  }

  // ---------- scraping (read-only) ----------
  const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const num = s => Number(String(s).replace(/,/g, ''));
  const cleanWhere = s => s.replace(/\s*\([\d,]+\)\s*$/, '');   // "(9212)" = distance from the previous slot; changes when slots move
  const XP_TABLE = [0,0,317,667,1054,1481,1953,2474,3049,3684,4385,5159,6014,6958,8000,9150,10420,11822,13371,15081,16969,19053,21354,23895,26700,29798,33218,36994,41163,45766,50848,56459,62655,69495,77048,85387,94594,104759,115982,128374,142055,157161,173839,192253,212584,235031,259815,287178,317390,350746,387574,428236,473130,522698,577426,637851,704565,778223,859548,949338,1048475,1157931,1278780,1412208,1559524,1722174,1901754,2100027,2318938,2560635,2827490,3122122,3447422,3806582,4203127,4640948,5124342,5658052,6247316,6897916,7616236,8409326,9284968,10251755,11319175,12497702,13798901,15235541,16821720,18573004,20506578,22641417,24998470,27600867,30474146,33646504,37149071,41016218,45285895,50000000,55204475,60950682,67295008,74299712,82033533,90572363,99999996,110408947,121901361,134590014,148599423,164067066,181144728,199999996,220817899,243802728,269180036,297198856,328134141,362289465,400000000];
  // skill tooltips look like "FishLevel 2949,359 / 50,848 XP" (level 29, 49,359 TOTAL XP of 50,848 needed for 30)
  function readSkills() {
    const out = {};
    document.querySelectorAll('[class*="tooltip"]').forEach(el => {
      const t = txt(el); const m = t.match(/^([A-Z][a-z]+)\s*Level/);
      if (!m) return;
      const sk = m[1].toLowerCase();
      if (out[sk]) return;
      const x = t.match(/([\d,]+)\s*\/\s*([\d,]+)\s*XP/);
      let L = null, xp = null;
      if (x) {
        const next = num(x[2]); const i = XP_TABLE.indexOf(next); if (i > 1) L = i - 1;
        xp = num(x[1]);
        if (L && (xp >= next || xp < XP_TABLE[L])) { const raw = x[1].replace(/,/g, ''), ls = String(L); if (raw.startsWith(ls)) xp = Number(raw.slice(ls.length)); }
      }
      if (!L) { const lm = t.match(/Level\s*(\d{1,3})(?!\d)/); if (lm) L = Number(lm[1]); }
      if (L) out[sk] = { lvl: L, xp: Number.isFinite(xp) ? xp : null };
    });
    return out;
  }
  function readOption(o) {
    const tip = o.querySelector('.icon-tooltip');
    if (!tip) return null;
    const name = txt(tip.querySelector('.tt-name'));
    if (!name) return null;
    const all = txt(tip);
    const lines = [...tip.querySelectorAll('.tt-line')].map(l => txt(l));
    const mat = tip.querySelector('[data-mat-line="qty"]');
    const questLines = [...tip.querySelectorAll('.tt-quest-line')].map(l => ({ text: txt(l), future: l.classList.contains('tt-quest-future') }));
    // the game lists every quest that wants this place, and under each one every step still to do there
    const quests = []; let qName = null;
    for (const l of questLines) {
      const a = l.text.match(/^Quest:\s*(.+)$/), b = l.text.match(/^Step\s*(\d+)\s*\/\s*(\d+)/i);
      if (a) qName = a[1].trim();
      else if (b && qName) quests.push({ name: qName, k: qName.toLowerCase(), n: Number(b[1]), m: Number(b[2]), future: l.future, text: l.text });
    }
    const q0 = quests.find(x => !x.future) || quests[0] || null;
    const col = all.match(/Collection:\s*(\d+)\s*\/\s*(\d+)/);
    const rolls = all.match(/([\d,]+)\s*loot rolls?/);
    return {
      name, where: cleanWhere(lines[0] || ''),
      tool: Object.keys(TOOLS).find(t => TOOLS[t].re.test(all)) || null,
      lucky: o.classList.contains('lucky') || /This task is lucky/.test(all),
      selected: isSelEl(o),
      optIndex: o.dataset.optionIndex !== undefined ? Number(o.dataset.optionIndex) : null,
      mat: mat ? { text: txt(mat), color: (mat.getAttribute('style') || '').match(/#[0-9a-f]{6}/i)?.[0] || null } : null,
      quests,
      questName: q0 ? q0.name : null,
      quest: q0 && !q0.future ? `${q0.name} — ${q0.text}` : null,
      questStep: q0 ? { n: q0.n, m: q0.m, future: q0.future } : null,
      col: col ? { have: Number(col[1]), total: Number(col[2]), rolls: rolls ? num(rolls[1]) : null } : null,
      qtyNow: txt(o.querySelector('.icon-qty')),
      el: o
    };
  }
  const optKey = o => o.name + '|' + o.where;
  // 1.19: the game marks the chosen option with .selected; also accept the usual other markers
  const isSelEl = o => o.classList.contains('selected') || /\b(is-)?(active|chosen|picked|current-pick)\b/.test(o.className) || o.getAttribute('aria-selected') === 'true' || o.getAttribute('aria-pressed') === 'true';
  const bareName = n => String(n).replace(/^(\[[^\]]*\]\s*)+/, '').trim().toLowerCase();
  // fallback: the row also prints the chosen task's name next to the icons; match it to one option
  function selFromLabel(r, opts) {
    const bits = [];
    r.querySelectorAll('*').forEach(e => { if (!e.children.length && !e.closest('.icon-option') && !e.closest('[class*="tooltip" i]')) bits.push(e.textContent); });
    const label = bits.join(' ').toLowerCase().replace(/\s+/g, ' ');
    if (!label.trim()) return null;
    const what = o => { const p = parseName(o.name); return p ? p.what.toLowerCase() : bareName(o.name); };
    let hit = opts.filter(o => label.includes(bareName(o.name)));
    if (hit.length !== 1) hit = opts.filter(o => label.includes(what(o)) && (opts.filter(x => what(x) === what(o)).length === 1 || (o.where && label.includes(o.where.toLowerCase()))));
    return hit.length === 1 ? hit[0] : null;
  }
  // 1.16: where each option sits in its row, counted from the LEFT (0 = left-most). The game's own
  // data-option-index starts at 1, which made the old labels read "2nd / 3rd / 4th".
  function rankOpts(opts) {
    const rs = opts.map(o => o.el.getBoundingClientRect());
    const vis = rs.every(r => r.width > 2 && r.height > 2);
    const ix = (o, i) => (o.optIndex !== null && o.optIndex !== undefined ? o.optIndex : i);
    opts.map((o, i) => i).sort((a, b) => (vis ? rs[a].left - rs[b].left : 0) || ix(opts[a], a) - ix(opts[b], b))
      .forEach((idx, r) => { opts[idx].pos = r; });
  }
  function readQueue() {
    const rows = [...document.querySelectorAll('.uq-icon-container')];
    let current = null, currentEl = null; const slots = []; let credits = null;
    rows.forEach(r => {
      const tips = txt(r);
      const opts = [...r.querySelectorAll('.icon-option')].map(readOption).filter(o => o && parseName(o.name));
      if (!opts.length) return;
      rankOpts(opts);
      if (opts.filter(o => o.selected).length !== 1) { const lb = selFromLabel(r, opts); if (lb) opts.forEach(o => { o.selected = o === lb; }); }
      if (!current && !slots.length && !/Reroll row/.test(tips)) { current = opts.find(o => o.selected) || opts[0]; currentEl = r; return; }
      const rowEl = r.closest('.queue-slot') || r;
      const sig = opts.map(o => optKey(o) + (o.lucky ? '*' : '')).sort().join('||');   // 1.20: sorted — clicking an option moves it in the row, the row is still the same
      const cost = (tips.match(/Reroll row\s*\((\d+)\s*credits?\)/) || [])[1];
      const cr = (tips.match(/You have\s*([\d,]+)\s*reroll credits/) || [])[1];
      if (cr) credits = num(cr);
      opts.forEach(o => { o.rowEl = rowEl; o.rowSig = sig; o.rerollCost = cost ? Number(cost) : null; });
      slots.push(opts);
    });
    // 1.18: rows below the game's draggable "NEW TASKS" bar are parked — they never run, new rows roll in above it
    const bar = newTasksBar();
    if (bar) {
      const bt = bar.getBoundingClientRect();
      slots.forEach(sl => {
        const re = sl[0].rowEl, rr = re.getBoundingClientRect();
        const below = bt.height > 0 && rr.height > 0 ? rr.top + rr.height / 2 > bt.top + bt.height / 2
          : !!(bar.compareDocumentPosition(re) & Node.DOCUMENT_POSITION_FOLLOWING) && !bar.contains(re);
        sl.forEach(o => { o.parked = below; });
      });
    }
    return { current, currentEl, slots, credits, bar: !!bar };
  }
  let barEl = null, fastSel = null;
  function newTasksBar() {
    if (barEl && barEl.isConnected && /new tasks/i.test(barEl.textContent) && barEl.textContent.length < 60) return barEl;
    barEl = null;
    const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (!/^\s*new tasks\b/i.test(n.nodeValue)) continue;
      const el = n.parentElement; if (!el || (host && host.contains(el)) || el.closest('[class*="chat"],[class*="tooltip"]')) continue;
      let e = el; while (e.parentElement && e.parentElement.textContent.trim().length < 60 && !e.parentElement.querySelector('.icon-option')) e = e.parentElement;   // the whole bar, not just its label
      barEl = e; break;
    }
    return barEl;
  }
  // "Moving to …" status = walking; used so the XP tracker only counts time spent actually doing the task
  let statusEl = null;
  function readStatus() {
    if (!statusEl || !statusEl.isConnected || !/Moving to|In combat|Idle/.test(statusEl.textContent)) {
      statusEl = null;
      const w = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) {
        const t = n.nodeValue;
        if (t.length < 80 && /(Moving to|In combat)/.test(t) && !(n.parentElement && n.parentElement.closest('[class*="chat"]'))) { statusEl = n.parentElement; break; }
      }
    }
    const t = statusEl ? statusEl.textContent : '';
    const m = t.match(/Moving to\s+(.+)$/);
    return { walking: !!m, dest: m ? m[1].trim() : null };
  }

  // ---------- bank (read from the item tooltips the game keeps on the page) ----------
  const EQUIP_SEL = '#equipment-panel,[class*="equipment-panel" i],[class*="equip-panel" i],[class*="paperdoll" i],[class*="loadout" i],[data-equip-slot]';
  const SLOT_RE = /^(head|helm|body|chest|legs|mainhand|main|weapon|offhand|off|shield|hands|gloves|feet|boots|belt|neck|amulet|ring|ammo|cape|back|tool)/i;
  const NOT_BANK_SEL = '[class*="collection" i],[class*="recipe" i],[class*="reward" i],[class*="drop" i],[class*="shop" i],[class*="loot" i],[class*="quest" i],[class*="barter" i]';
  // The game puts each item's id on an element INSIDE the item's slot (usually inside its hover tooltip), so
  // work per slot: one slot = one item, and its "Qty: N" lives in that tooltip.
  const slotOf = el => el.closest('.inv-slot') || (el.closest('[class*="tooltip"]') ? el.closest('[class*="tooltip"]').parentElement : el);
  function iconId(el) { const im = el && el.querySelector('img'); const m = im && (im.getAttribute('src') || '').match(/icons\/items\/([^./?#]+)\.png/); return m ? m[1] : null; }
  function slotItemId(slot) { const d = slot.querySelector('[data-item-id]'); return (d && d.dataset.itemId) || slot.dataset.itemId || iconId(slot); }
  function itemSlots(root) {
    const out = [], seen = new Set();
    (root || document).querySelectorAll('[data-item-id]').forEach(el => {
      if (host.contains(el)) return;
      const slot = slotOf(el); if (!slot || seen.has(slot)) return;
      seen.add(slot); out.push({ id: el.dataset.itemId, slot });
    });
    (root || document).querySelectorAll('.inv-slot').forEach(slot => {   // slots that only have an icon
      if (seen.has(slot) || host.contains(slot) || slot.classList.contains('empty')) return;
      const id = iconId(slot); if (id) { seen.add(slot); out.push({ id, slot }); }
    });
    return out;
  }
  const shortNum = t => { const m = String(t).replace(/,/g, '').match(/^x?([\d.]+)\s*([kKmMbB]?)$/); if (!m) return null; return Math.round(Number(m[1]) * ({ k: 1e3, m: 1e6, b: 1e9 }[m[2].toLowerCase()] || 1)); };
  function itemQty(slot) {
    const tip = slot.matches('[class*="tooltip"]') ? slot : slot.querySelector('[class*="tooltip"]');
    const m = (tip ? txt(tip) : '').match(/Qty:\s*([\d,]+)/i) || txt(slot).match(/Qty:\s*([\d,]+)/i);
    if (m) return num(m[1]);
    for (const qe of slot.querySelectorAll('[class*="qty" i],[class*="count" i],[class*="amount" i],[class*="stack" i]')) {
      if (tip && tip.contains(qe)) continue;
      const v = shortNum(txt(qe)); if (v !== null) return v;
    }
    return null;
  }
  // The bank is its own tab (#tab-bank). Only icons in there count, so recipes, the collection log, rewards,
  // the barter panel and your gear never get mistaken for bank items.
  let bankBox = null;
  function findBankBox() {
    if (bankBox && bankBox.isConnected) return bankBox;
    let b = document.querySelector('#tab-bank, [id*="bank" i].tab-content, .bank-layout');
    if (!b) { // fall back: the biggest named bank area
      const named = new Map();
      for (const { slot } of itemSlots()) { if (slot.closest(EQUIP_SEL) || slot.closest(NOT_BANK_SEL)) continue; const x = slot.closest('[class*="bank" i],[id*="bank" i]'); if (x) named.set(x, (named.get(x) || 0) + 1); }
      let n = 0; for (const [x, c] of named) if (c > n) { b = x; n = c; }
      if (n < 8) b = null;
    }
    bankBox = b;
    return b;
  }
  const ownText = el => el ? [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue).join(' ').replace(/\s+/g, ' ').trim() : '';
  const firstNum = t => { const m = String(t || '').match(/[\d,]+/); return m ? num(m[0]) : null; };
  function dashKey(name) {   // "[T2] Fish Raw Crab ×156" / "1. [T1] Kill 37 Feeble Treant"  ->  "fish|raw crab|156"
    const n = String(name).replace(/^\s*(▶|\d+\.)\s*/, '').replace(/^(\[[^\]]*\]\s*)+/, '').trim();
    let m = n.match(/^([A-Za-z]+)\s+(.+?)\s*×\s*([\d,]+)$/); if (m) return `${m[1]}|${m[2]}|${num(m[3])}`.toLowerCase();
    m = n.match(/^([A-Za-z]+)\s+([\d,]+)\s+(.+)$/); if (m) return `${m[1]}|${m[3]}|${num(m[2])}`.toLowerCase();
    return n.toLowerCase();
  }
  function readDashboard() {
    const d = document.querySelector('#dashboard-panel'); if (!d) return;
    const c = d.querySelector('.dashboard-content'); if (!c || !c.children.length) return;
    const tab = txt(d.querySelector('.dashboard-tab.active'));
    const now = Date.now(); let ch = false;
    const cells = () => Object.fromEntries([...c.querySelectorAll('.dash-cell')].map(x => [txt(x.querySelector('.dash-cell-label')).toLowerCase(), txt(x.querySelector('.dash-cell-val'))]));
    if (tab === 'Queue') {
      const q = {};
      c.querySelectorAll('.dash-q-row').forEach(r => {
        const name = ownText(r.querySelector('.dash-q-name')) || txt(r.querySelector('.dash-q-name')); if (!name) return;
        const subs = [...((r.querySelector('.dash-q-sub') || {}).children || [])].map(txt);
        let pct = null, secs = null;
        for (const t of subs) { const m = t.match(/^(?:(\d+)%\s*·\s*)?(?:(\d+)h\s*)?(?:(\d+)m)?$/); if (m && (m[2] || m[3])) { pct = m[1] ? Number(m[1]) : null; secs = ((Number(m[2]) || 0) * 60 + (Number(m[3]) || 0)) * 60; } }
        const estEl = [...r.querySelectorAll('.dash-q-rate span')].find(x => !x.className), calEl = r.querySelector('.dash-cal-dn,.dash-cal-up');
        const e = { xp: firstNum(txt(r.querySelector('.dash-q-xp'))), pct, secs, est: estEl ? firstNum(txt(estEl)) : null, cal: calEl ? firstNum(txt(calEl)) : null };
        const key = dashKey(name); q[key] = e;
        const verb = key.split('|')[0];
        if (e.est && e.cal && verb !== 'kill') dash.calib[verb] = { f: e.cal / e.est, est: e.est, cal: e.cal, t: now };
        r.querySelectorAll('.dash-q-alt').forEach(a => { const nm = ownText(a.querySelector('.dash-q-alt-name')) || txt(a.querySelector('.dash-q-alt-name')); if (nm) q[dashKey(nm)] = { xp: firstNum(txt(a.querySelector('.dash-q-alt-xp'))), out: !!a.querySelector('.dash-tag-out') }; });
      });
      if (Object.keys(q).length && JSON.stringify(q) !== JSON.stringify(dash.queue)) { dash.queue = q; ch = true; }
      dash.t = now;
    } else if (tab === 'Scrolls') {
      const cl = cells();
      const list = [...c.querySelectorAll('.dash-q-row')].map(r => ({ name: txt(r.querySelector('.dash-q-name')), prog: txt(r.querySelector('.dash-q-xp')), wps: [...r.querySelectorAll('.dash-scroll-wp')].map(x => txt(x).replace(/^📍\s*/, '')) }));
      const sc = { count: firstNum(cl.scrolls) || list.length, ready: firstNum(cl.ready) || 0, list, t: now };
      if (JSON.stringify({ ...sc, t: 0 }) !== JSON.stringify({ ...(dash.scrolls || {}), t: 0 })) { dash.scrolls = sc; ch = true; lastQueueSig = ''; } else dash.scrolls.t = now;
    } else if (tab === 'Quests') {
      const list = [...c.querySelectorAll('.dash-q-row')].map(r => { const pr = (txt(r.querySelector('.dash-q-xp')).match(/(\d+)\s*\/\s*(\d+)/) || []); return { name: txt(r.querySelector('.dash-q-name')), done: Number(pr[1]) || 0, of: Number(pr[2]) || 0, ready: /READY/i.test(txt(r.querySelector('.dash-q-xp'))), type: txt(r.querySelector('.dash-q-step .dash-tag')), step: txt(r.querySelector('.dash-q-step-text')), reward: txt(r.querySelector('.dash-q-sub')) }; }).filter(x => x.name);
      if (JSON.stringify(list) !== JSON.stringify((dash.quests || {}).list)) { dash.quests = { list, t: now }; ch = true; lastQueueSig = ''; } else dash.quests.t = now;
    } else if (tab === 'Food') {
      const cl = cells(); const heal = firstNum(cl['banked heal']);
      if (heal !== null && (!dash.food || dash.food.heal !== heal)) { dash.food = { heal, t: now }; ch = true; }
    }
    if (ch) store.saveDash();
  }
  function readBank() {
    const box = findBankBox(); if (!box) return;
    const found = {}; let unknown = 0;
    let slots = [...box.querySelectorAll('.inv-slot.bank-slot')];
    if (!slots.length) slots = itemSlots(box).map(x => x.slot);
    for (const slot of slots) {
      if (slot.classList.contains('bank-scrap-slot') || slot.closest(EQUIP_SEL) || slot.closest(NOT_BANK_SEL)) continue;
      const id = slotItemId(slot); if (!id) continue;
      let q = slot.classList.contains('bank-placeholder') ? 0 : itemQty(slot);
      if (q === null) { unknown++; q = 1; }              // we know it's there even if the count isn't shown
      found[id] = Math.max(found[id] || 0, q);
    }
    if (Object.keys(found).length < 8) return;           // bank not loaded on the page yet
    bank.unknownQty = unknown;
    if (awayBase && awayBase.bank && sess.away && sess.away.open && !awayBase.bankDone) {
      awayBase.bankDone = true;
      const nm = id => (DATA && (DATA.itemName[id] || DATA.prettify(id))) || id;
      sess.away.bank = [...new Set([...Object.keys(found), ...Object.keys(awayBase.bank)])].map(id => ({ n: nm(id), d: (found[id] || 0) - (awayBase.bank[id] || 0) })).filter(x => x.d).sort((a, b) => b.d - a.d);
    }
    bank.items = found; bank.t = Date.now();
    if (!bank.start || bank.start.session !== sess.started) bank.start = { session: sess.started, items: { ...found } };
    store.saveBank();
  }

  // worn gear: item icons that sit inside the game's equipment panel (only when it's on the page)
  function readEquipped() {
    if (!DATA || !DATA.gear) return;
    const panel = document.querySelector('#equipment-panel') || document.querySelector(EQUIP_SEL);
    if (!panel) return;
    const out = {};
    for (const { id, slot } of itemSlots(panel)) {
      const g = DATA.gear[id];
      const cls = (String(slot.className).match(/slot-([a-z]+)/i) || [])[1];
      if (g) out[g.slot] = id; else if (cls && SLOT_RE.test(cls)) out[cls] = id;
    }
    bank.equipped = out; bank.eqKnown = true; bank.eqT = Date.now(); store.saveBank();
  }

  // ---------- collection log (which rare drops you own) ----------
  const normItem = t => t.toLowerCase().replace(/^(\[[^\]]*\]\s*)+/, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  function myName() {
    for (let el = statusEl, i = 0; el && i < 3; el = el.parentElement, i++) {
      const m = el.textContent.match(/^\s*([A-Za-z0-9_\-]{2,24})\s*·/); if (m) return m[1];
    }
    return null;
  }
  function setOwned(d, on) { // shared drops change together, like in the game's log
    for (const x of d.siblings || [d]) { if (on) colOn(x.key); else colDrop(x.key); }
    store.saveCol();
  }
  function markItem(mobKey, itemText, qty, source) {
    const mb = DATA && DATA.mob[mobKey]; if (!mb) return false;
    const n = normItem(itemText);
    const d = mb.allDrops.find(x => normItem(x.name) === n && (!qty || x.qty === qty)) || mb.allDrops.find(x => normItem(x.name) === n);
    if (!d) return false;
    if (!colSrc[d.sk]) { colSrc[d.sk] = { mob: mb.name, t: Date.now() }; store.saveCol(); }
    if (col[d.key]) return false;
    setOwned(d, true);
    if (!d.unique) return false;   // shared or common drop: remembered for syncing only, not tracked
    flash(`Collection: ${d.name}${d.qty > 1 ? ' ×' + d.qty : ''} from ${mb.name} checked off (${source})${d.shared > 1 ? ` — counts for all ${d.shared} monsters that drop it` : ''}`);
    lastQueueSig = '';
    return true;
  }
  // 1) your own "received a rare drop: [T2] Silk Thread from Feeble Treant!" chat messages
  const seenChat = new Set();
  function scanChat() {
    const me = myName(); if (!me) return;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT);
    let el, n = 0;
    while ((el = w.nextNode()) && n < 4000) {
      n++;
      if (el.children.length > 6) continue;
      const t0 = el.textContent; if (!t0 || t0.length > 220 || !/received a rare drop/i.test(t0)) continue;
      const t = t0.replace(/^\s*\[\d+:\d+\]\s*/, '');
      const m = t.match(/^\s*(\S+?):?\s*received a rare drop:\s*(?:\[[^\]]*\]\s*)*(?:(\d+)\s*x?\s*)?(.+?)\s+from\s+(.+?)!?\s*$/i);
      if (!m || m[1].replace(/:$/, '') !== me) continue;
      const key = t.trim(); if (seenChat.has(key)) continue; seenChat.add(key);
      markItem(m[4].trim().toLowerCase(), m[3], m[2] ? Number(m[2]) : null, 'from chat');
    }
  }
  // 2.3: the game's own "New Collection! Received [T2] Silk Thread as a Feeble Treant drop." lines. Only your own first-time
  // items get one, and they're never replayed after a refresh. Ticks the item off and texts your phone. A monster's shared
  // and common drops stay out, like everywhere else in the Coach.
  const seenNew = new Set(), dropSent = new Map();
  function scanNewItems() {
    document.querySelectorAll('.chat-message.chat-msg-game').forEach(el => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!/New Collection! Received/i.test(t) || seenNew.has(t)) return;
      seenNew.add(t);
      const m = t.match(/New Collection! Received (?:an? (?=SHINY ))?(.+?) (?:as an? (.+?) (?:drop|milestone)|from (?:an? |the )?(.+?))\.(?: \+[\d,.]+ .*)?$/i); if (!m) return;
      const item = m[1], src = (m[2] || m[3]).replace(/^(\[[^\]]*\]\s*)+/, ''), mb = m[2] && DATA ? DATA.mob[src.toLowerCase()] : null;
      let tail = '';
      if (mb) {
        const n = normItem(item), d = mb.allDrops.find(x => normItem(x.name) === n);
        if (d) { markItem(src.toLowerCase(), item, null, 'from chat'); if (!d.unique) return; tail = ` (${mb.drops.filter(x => col[x.key]).length}/${mb.drops.length})`; }
      }
      const key = normItem(item) + '|' + src.toLowerCase(), now = Date.now();
      if (now - (dropSent.get(key) || 0) < 10 * 60e3) return;
      dropSent.set(key, now);
      alertOnce('drop|' + key + '|' + now, 'New item', `${item} from ${src}${tail}`, 'drop');
    });
  }
  // 2.3: text for each lucky task as it turns up. A task that drops out of view for a moment isn't new again, and what was
  // already there is remembered over a refresh.
  let luckySeen = null;
  // 2.4: a lucky Slay task is worth stretching with The Extender (some kills don't count toward the task, all XP still does),
  // so say so once when one gets into the next three rows. Only for the option you picked or the Coach would pick.
  let extSeen = null;
  function checkExtender(q) {
    const told = new Set(); if (!extSeen || !lastSlots || !lastPlan || cfg.combat === false) return told;
    const now = Date.now(), here = {}, all = {}, at = {}; let ch = false, pos = 0, secs = 0;
    const e = currentEstimate(q); let timed = !q.current || !!(e && e.secs !== null); if (e && e.secs) secs = e.secs;
    q.slots.forEach(row => {
      if (row[0].parked) return;
      pos++;
      const sl = lastSlots.find(x => x[0].rowSig === row[0].rowSig) || [], sel = row.find(o => o.selected);
      const cur = sel && sl.find(x => optKey(x.src) === optKey(sel)), pick = lastPlan.chosen.order.find(x => x.rowSig === row[0].rowSig);
      const x = [cur, pick].find(y => y && y.lucky && y.skill === 'kill' && !y.low);
      if (x) { all[x.label] = (all[x.label] || 0) + 1; if (pos <= EXT_ROWS) { here[x.label] = (here[x.label] || 0) + 1; at[x.label] = { x, pos, secs: timed ? secs : null, unset: x !== cur }; } }
      const run = cur || pick; if (run) secs += run.secs + run.bankSecs; else timed = false;
    });
    for (const [k2, n] of Object.entries(here)) {
      if (extSeen[k2] && n <= extSeen[k2].n) continue;
      const a = at[k2]; extSeen[k2] = { n, t: now }; ch = true; told.add(k2);
      alertOnce('ext|' + k2 + '|' + now, 'Lucky Slay coming up: Extender time', `${k2} is #${a.pos} in your queue${a.secs !== null ? `, starts in about ${dur(a.secs)}` : ''}. Put The Extender on before it starts.${a.unset ? ' Pick the lucky option in that row too.' : ''}`, 'ext');
    }
    for (const [k2, v] of Object.entries(extSeen)) {
      if (all[k2] >= v.n) { if (now - v.t > 20e3) ch = true; v.t = now; }
      else if (now - v.t > 60e3) { if (all[k2]) extSeen[k2] = { n: all[k2], t: now }; else delete extSeen[k2]; ch = true; }
    }
    if (ch) set({ swExt: extSeen });
    return told;
  }
  const EXT_ROWS = 3;
  function checkLucky(slots, told) {
    if (!luckySeen || !slots) return;
    const now = Date.now(), cnt = {}, ex = {}; let ch = false;
    slots.forEach(sl => sl.forEach(o => {
      if (!o.lucky || (o.skill === 'kill' && cfg.combat === false)) return;
      if (cfg.luckyMinTier > 0 && !(o.lTier >= cfg.luckyMinTier)) return;
      cnt[o.label] = (cnt[o.label] || 0) + 1; ex[o.label] = o;
    }));
    for (const [k2, n] of Object.entries(cnt)) {
      const was = luckySeen[k2];
      if (!was || n > was.n) { const o = ex[k2]; if (!told || !told.has(k2)) phonePush('lucky', 'Lucky task', `${k2} @ ${o.node.name} (row ${o.slotNo})`); luckySeen[k2] = { n, t: now }; ch = true; }
      else if (n === was.n) { if (now - was.t > 20e3) ch = true; was.t = now; }
    }
    for (const [k2, v] of Object.entries(luckySeen)) if (now - v.t > 60e3 && (cnt[k2] || 0) < v.n) { if (cnt[k2]) luckySeen[k2] = { n: cnt[k2], t: now }; else delete luckySeen[k2]; ch = true; }
    if (ch) set({ swLucky: luckySeen });
  }
  // 2) the game's Collection log window, whenever you have it open: rows like "Feeble Goblin 13/17 · 76.5% · 275 loot rolls"
  //    with one icon per item. Only trusted when the number of ticked icons matches the game's own count.
  function scanCollectionWindow() {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let t, found = 0;
    while ((t = w.nextNode())) {
      if (!/loot rolls/.test(t.nodeValue)) continue;
      let head = t.parentElement;
      for (let i = 0; i < 3 && head && !/\d+\s*\/\s*\d+/.test(head.textContent); i++) head = head.parentElement;
      if (!head) continue;
      const hm = head.textContent.replace(/\s+/g, ' ').match(/^\s*(.+?)\s+(\d+)\s*\/\s*(\d+)\s*·/);
      if (!hm) continue;
      const mb = DATA.mob[hm[1].trim().toLowerCase()]; if (!mb || !mb.allDrops.length) continue;
      const have = Number(hm[2]), total = Number(hm[3]);
      const rm = head.textContent.replace(/\s+/g, ' ').match(/([\d,]+)\s*loot rolls?/) || t.nodeValue.match(/([\d,]+)\s*loot rolls?/);
      if (rm && colRolls[mb.name.toLowerCase()] !== num(rm[1])) { colRolls[mb.name.toLowerCase()] = num(rm[1]); store.saveCol(); }
      if (total !== mb.allDrops.length) continue;
      let row = head.parentElement, imgs = [];
      for (let i = 0; i < 4 && row; i++, row = row.parentElement) {
        imgs = [...row.querySelectorAll('img')].filter(im => /icons\/items\//.test(im.getAttribute('src') || ''));
        if (imgs.length >= total) break;
      }
      if (imgs.length !== total) continue;
      const owned = imgs.map(im => {
        const cell = im.parentElement;
        const cls = ((cell && cell.className) || '') + ' ' + (im.className || '') + ' ' + ((cell && cell.parentElement && cell.parentElement.className) || '');
        if (/(^|\s|-)(locked|missing|unowned|not-?owned|empty)/i.test(cls)) return false;
        if (/(collected|owned|obtained|unlocked|done|have|got|check)/i.test(cls)) return true;
        if (cell && /✓|✔/.test(cell.textContent)) return true;
        const cs = getComputedStyle(im), cc = cell ? getComputedStyle(cell) : cs;
        const dim = /grayscale|brightness\(0?\.[0-5]/.test(cs.filter + cc.filter) || Number(cs.opacity) < 0.75 || Number(cc.opacity) < 0.75;
        return !dim;
      });
      if (owned.filter(Boolean).length !== have) continue;   // can't read it reliably: leave your list alone
      let changed = false;
      mb.allDrops.forEach((d, i) => { const want = owned[i] ? 1 : 0; if (!!col[d.key] !== !!want) { changed = true; if (want) colOn(d.key); else colDrop(d.key); } });
      if (changed) { store.saveCol(); lastQueueSig = ''; found++; }
    }
    if (found) flash(`Collection log synced (${found} monster${found > 1 ? 's' : ''} updated)`);
  }
  function scanTaskCollections() {
    if (!DATA) return;
    let changed = 0;
    document.querySelectorAll('.uq-tooltip').forEach(tt => {
      if (host.contains(tt)) return;
      const line = [...tt.querySelectorAll('.tt-line')].find(l => /Collection:\s*\d+\s*\/\s*\d+/.test(l.textContent)); if (!line) return;
      const m = txt(tt.querySelector('.tt-name')).match(/Kill\s+[\d,]+\s+(.+)$/i); if (!m) return;
      const mk = m[1].trim().toLowerCase(), mb = DATA.mob[mk]; if (!mb || !mb.allDrops || !mb.allDrops.length) return;
      const box = line.nextElementSibling; if (!box) return;
      const cells = [...box.children].map(sp => ({ id: iconId(sp), on: /✓|✔/.test(sp.textContent) })).filter(c => c.id);
      if (cells.length !== mb.allDrops.length) return;
      const rm = line.textContent.match(/([\d,]+)\s*loot rolls?/);
      if (rm && colRolls[mk] !== num(rm[1])) { colRolls[mk] = num(rm[1]); changed++; }
      cells.forEach((c, i) => {
        const d = mb.allDrops.find(x => x.id === c.id) || mb.allDrops[i]; if (!d) return;
        if (c.on && !col[d.key]) { colOn(d.key); changed++; }
        else if (!c.on && col[d.key]) { colDrop(d.key); changed++; }
      });
    });
    if (changed) { store.saveCol(); lastQueueSig = ''; }
  }
  // text format for sharing / importing: "Feeble Goblin: Copper Dagger, Raw Perch x50, Feeble Gem"
  function exportCol() {
    return Object.values(DATA.mob).filter(m => m.drops && m.drops.some(d => col[d.key]))
      .map(m => `${m.name}: ${m.drops.filter(d => col[d.key]).map(d => d.name + (d.qty > 1 ? ' x' + d.qty : '')).join(', ')}`).join('\n');
  }
  function importCol(text) {
    let mobs = 0, items = 0; const bad = [];
    for (const line of text.split(/\n+/)) {
      const m = line.match(/^\s*([^:]+):\s*(.*)$/); if (!m) continue;
      const mb = DATA.mob[m[1].trim().toLowerCase()]; if (!mb) { bad.push(m[1].trim()); continue; }
      mb.allDrops.forEach(d => { if (col[d.key]) colDrop(d.key); });
      mobs++;
      for (const raw of m[2].split(',')) {
        const it = raw.trim(); if (!it) continue;
        const q = it.match(/^(.*?)\s*[x×]\s*(\d+)$/);
        const nm = normItem(q ? q[1] : it), qty = q ? Number(q[2]) : 1;
        const d = mb.allDrops.find(x => normItem(x.name) === nm && x.qty === qty) || mb.allDrops.find(x => normItem(x.name) === nm);
        if (d) { colOn(d.key); if (d.unique) items++; } else bad.push(`${mb.name}: ${it}`);
      }
    }
    store.saveCol(); lastQueueSig = '';
    return { mobs, items, bad };
  }

  // ---------- turn a tooltip into planner numbers ----------
  const VERB = { fish: 'fish', cook: 'cook', mine: 'mine', smith: 'smith', forage: 'forage', craft: 'craft', invoke: 'invoke', imbue: 'imbue', farm: 'farm', brew: 'brew', plunder: 'plunder', barter: 'barter', bard: 'bard', discover: 'discover', vigor: 'vigor', kill: 'kill' };
  function parseName(name) {
    const m = name.match(/^(?:\[[^\]]*\]\s*)*([A-Za-z]+)\s+([\d,]+)\s+(.+)$/);
    if (!m) return null;
    const tier = (name.match(/\[T(\d+)\]/) || [])[1];
    return { verb: VERB[m[1].toLowerCase()] || null, qty: num(m[2]), what: m[3].trim(), tier: tier !== undefined ? Number(tier) : null };
  }
  const isFocus = s => (cfg.focusSet || []).includes(s);
  const weightOf = s => ((cfg.focusSet || []).length ? (isFocus(s) ? cfg.focusWeight : cfg.nonFocusWeight) : 1) * (s === 'slay' ? cfg.slayWeight : 1) * (cfg.unlockNudge !== false && nearUnlock.has(s) ? 1.1 : 1);
  // per-kill numbers: measured from your own fights once there are 10+ kills, otherwise estimated from the game data
  const LK_SLAY = 2, LK_COMBAT = 1.35;   // 2x Slay XP, 2x XP in the combat skill you train (about a third of a kill's combat XP)
  function mobRates(name, lucky) {
    const r = mobRates0(name), L = (mobStats[name.toLowerCase()] || {}).lk, seen = L && L.kills >= 10 && L.secs > 0;
    const a = seen ? { slay: L.slay / L.kills, combat: L.combat / L.kills, secs: L.secs / L.kills } : null;
    if (lucky) {
      const slay = r.slayPerKill * LK_SLAY, combat = r.xpPerKill * LK_COMBAT;
      // your own lucky kills count, unless they're far off what the normal ones say (The Extender/Reducer or a sleeping tab skews the kill count)
      const fair = a && (!r.measured || ((a.slay + a.combat) / (slay + combat) > 0.6 && (a.slay + a.combat) / (slay + combat) < 1.8));
      return fair ? { ...r, secPerKill: a.secs, xpPerKill: a.combat, slayPerKill: a.slay } : { ...r, xpPerKill: combat, slayPerKill: slay };
    }
    // only fought on lucky tasks so far: turn those back into normal kills
    return !r.measured && a && a.secs > 1 ? { ...r, secPerKill: a.secs, xpPerKill: a.combat / LK_COMBAT, slayPerKill: a.slay / LK_SLAY, measured: true } : r;
  }
  function mobRates0(name) {
    const mb = DATA.mob[name.toLowerCase()] || { life: 20, slay: 8, node: name, rare: [] };
    const st = mobStats[name.toLowerCase()];
    if (st && st.kills >= 10 && st.secs > 0) return { mb, secPerKill: st.secs / st.kills, xpPerKill: st.combat / st.kills, slayPerKill: st.slay / st.kills || mb.slay, measured: true };
    // 1.19: per kill, damage dealt = the mob's life: 0.5× to your combat skill + 0.2× Life + 0.2× Dodge/Defend = 0.9 × life,
    // plus Spirit XP on every kill (it was missing, so unmeasured monsters looked worse than they are). Slay XP is separate.
    const spirit = typeof mb.spirit === 'number' ? mb.spirit : Math.floor((mb.life || 20) / 2);
    // phone 2.0: scale the estimate by how far it was off on the monsters you HAVE measured (10+ kills) — the plain
    // estimate came out at about half the real combat XP, which made every unmeasured fight look worse than it is
    const est = m2 => m2.life * 0.9 + (typeof m2.spirit === 'number' ? m2.spirit : Math.floor((m2.life || 20) / 2));
    const rs = Object.entries(mobStats).filter(([n2, s2]) => s2 && s2.kills >= 10 && s2.combat > 0 && DATA.mob[n2]).map(([n2, s2]) => (s2.combat / s2.kills) / est(DATA.mob[n2])).sort((x, y) => x - y);
    const kf = rs.length ? Math.min(3, Math.max(0.5, rs[rs.length >> 1])) : 1;
    // 2.1.1: same for time: how long your measured monsters really took per HP, on any device
    const ts = Object.entries(mobStats).filter(([n2, s2]) => s2 && s2.kills >= 10 && s2.secs > 0 && DATA.mob[n2] && DATA.mob[n2].life > 0).map(([n2, s2]) => s2.secs / s2.kills / DATA.mob[n2].life).sort((x, y) => x - y);
    const sph = ts.length >= 3 ? ts[ts.length >> 1] : cfg.secPerHp;
    return { mb, secPerKill: mb.life * sph, xpPerKill: (mb.life * 0.9 + spirit) * kf, slayPerKill: mb.slay, measured: false, kf };
  }
  // food in the bank (cooked fish etc.). null = bank not read yet
  function bankFoodTotal() {
    if (!bank.items || !bank.t || !DATA || !DATA.food) return null;
    return Object.entries(bank.items).reduce((a, [id, q]) => a + (DATA.food[id] && DATA.food[id].kind === 'food' ? q : 0), 0);
  }
  let gameF = {};   // phone 2.0: per-skill correction from the game's own Dashboard numbers
  function toPlanOption(o, levels, travel, raw, noGame) {   // raw = the plain model (no corrections from your measurements)
    const p = parseName(o.name);
    if (!p || !p.verb) return null;
    const vig = (levels.vigor && levels.vigor.lvl) || 1;
    let node, secs, xp, slay = 0, skill = p.verb, note = '', colNote = '', bonus = 0, perUnit, low = false, colMiss = 0, matShort = null;
    let xpFull = null, matIn = null, matOut = null, matHave = null, foodUse = null, foodOut = 0, cf = null, exact = false, tierN = null;
    const bf = bankFoodTotal(), foodLow = bf !== null && bf < cfg.foodMin;
    if (p.verb === 'kill') {
      const r = mobRates(p.what, o.lucky);
      node = P.findNode(WORLD, r.mb.node) || P.findNode(WORLD, p.what);
      secs = p.qty * r.secPerKill; perUnit = r.secPerKill;
      xp = p.qty * r.xpPerKill;
      slay = p.qty * r.slayPerKill;
      const fpk = foodPerKill(p.what); if (fpk !== null) foodUse = p.qty * fpk;
      const myS = levels.slay && levels.slay.lvl;
      if (cfg.combat === false) { low = true; note = 'Combat is off (⚔ on the Plan tab)'; }
      else if (foodLow) { low = true; note = `Only ${bf} food in the bank (keep ${cfg.foodMin}+) — restock with Fish/Cook before more Slay`; }
      else if (myS && r.mb.slayReq && myS - r.mb.slayReq >= 10 && !(o.lucky && (cfg.luckyMinTier > 0 ? (p.tier ?? mobTier(p.what)) >= cfg.luckyMinTier : luckyGap('kill', mobTier(p.what), levels) !== null && luckyGap('kill', mobTier(p.what), levels) <= (cfg.luckyTiers || 0)))) { low = true; note = `Mob is Slay ${r.mb.slayReq}, ${myS - r.mb.slayReq} under your Slay ${myS} — not worth it, reroll`; }
      const uq = r.mb.drops || [];
      if (o.col && uq.length) {   // only the monster's unique drops count (shared and common drops are ignored)
        const miss = o.col.have >= o.col.total ? [] : uq.filter(d => !col[d.key]);
        if (miss.length) {
          colMiss = miss.length;
          const exp = Math.min(miss.length, p.qty * miss.reduce((a, d) => a + d.p, 0));
          bonus = exp * cfg.collectionValue;
          colNote = `Unique drops ${uq.length - miss.length}/${uq.length} · ~${exp < 0.1 ? exp.toFixed(2) : exp.toFixed(1)} new item${exp >= 0.95 && exp < 1.05 ? '' : 's'} expected` + (miss.length <= 4 ? ` (missing: ${miss.map(d => d.name).join(', ')})` : '');
        } else colNote = `Unique drops ${uq.length}/${uq.length} ✓ complete`;
      }
    } else {
      node = P.findNode(WORLD, o.where);
      const list = (DATA.act[skill] && DATA.act[skill].list) || [];
      const nw = normAct(p.what);
      const known = list.find(x => x.n === nw) || list.find(x => x.name.toLowerCase() === p.what.toLowerCase());
      // value = tier × quantity: XP per success comes from the tier, not from looking up the exact item,
      // so a tier you haven't looted yet is valued the same way as one you have
      const tier = Math.max(0, Math.min(10, p.tier !== null && p.tier !== undefined ? p.tier : known && known.tier !== undefined ? known.tier : 0));
      tierN = tier;
      // 1.15: when the game's own activity file has this exact task, use its real XP and level requirement
      exact = cfg.exactXp !== false && !!known && typeof known.xp === 'number' && known.xp > 0 && (p.tier === null || known.tier === undefined || known.tier === p.tier);
      const a = exact ? { tier, req: known.req || tierReq(tier), xp: known.xp, fail: known.fail || Math.max(1, Math.round(known.xp / 10)) }
        : { tier, req: tierReq(tier), xp: TIER_XP[tier], fail: Math.max(1, Math.round(TIER_XP[tier] / 10)) };
      const lvl = (levels[skill] && levels[skill].lvl) || a.req;
      const top = bestAct(skill, lvl);
      if (top && top.a.tier !== undefined && top.a.tier - tier >= 2 && !o.lucky) note = `${top.a.tier - tier} tiers below your best (${top.a.name.replace(/^(\[[^\]]*\]\s*)+/, '')})`;
      const raw = 0.70 + (lvl - a.req) / 100;                 // success; anything over 100% makes actions faster
      const t = Math.max(2, 10 - (lvl - 1) * 0.01 - 0.005 * (vig + 1) - Math.max(0, raw - 1) * 100 * 0.05);
      const sr = o.lucky ? 1 : Math.min(1, raw);
      secs = p.qty * t; perUnit = t;
      xp = p.qty * (sr * a.xp + (1 - sr) * a.fail) * (o.lucky ? 2 : 1);
      // 1.15: correct for your real speed and XP (measured on finished tasks of this skill / tier)
      cf = raw ? null : calibFor(skill, tier, o.lucky);
      if (cf) { secs *= cf.t; perUnit *= cf.t; xp *= cf.x; }
      xpFull = xp;
      if (known && PAIR[skill] && known.input) matIn = { id: known.input, per: known.inQty || 1, need: p.qty * (known.inQty || 1) };
      if (known && GATHER.includes(skill)) matOut = { id: known.out || known.id, n: p.qty };
      if (skill === 'cook') foodOut = p.qty;
      if (o.mat && /available/.test(o.mat.text || '')) matHave = num((o.mat.text.match(/^([\d,]+)/) || [0, '0'])[1]);
      if (o.mat && o.mat.color && /available/.test(o.mat.text)) { // processing short on materials: scrap fallback pays half XP
        const have = num((o.mat.text.match(/^([\d,]+)/) || [0, '0'])[1]);
        const short = Math.max(0, p.qty - have);
        xp *= (p.qty - short * 0.5) / p.qty;
        note = have === 0 ? 'no materials — scrap only (half XP)' : `only ${have} materials — ${short} will use scrap`;
        matShort = have === 0 ? 'out' : 'short';
      }
    }
    if (!node) return null;
    // phone 2.0: the game's Dashboard shows its own time (and skilling XP) for every picked task. Use those as-is, and
    // scale the other options of the same skill by how far the model was off — solid numbers from the first tap.
    let gameUsed = null;
    if (!raw && !noGame && cfg.gameNumbers !== false && dash.queue && Date.now() - dash.t < 6 * 3600e3) {
      const known = p.verb === 'kill' && Object.values(mobStats).filter(s2 => s2 && s2.kills >= 10 && s2.secs > 0).length >= 3;   // 2.1.2: your own fight times beat the game's estimate, which runs well over what you really need
      const g = known ? null : dash.queue[`${p.verb}|${p.what.toLowerCase()}|${p.qty}`], gf = known ? null : gameF[p.verb];
      if (g && g.secs > 0 && secs > 0) { const f = g.secs / secs; secs = g.secs; perUnit *= f; gameUsed = 'game'; }
      else if (gf && gf.t && !o.lucky) { secs *= gf.t; perUnit *= gf.t; gameUsed = 'skill'; }
      if (p.verb !== 'kill') {
        if (g && g.xp > 0 && xp > 0) { const f = g.xp / xp; xp = g.xp; if (xpFull) xpFull *= f; gameUsed = 'game'; }
        else if (gf && gf.x && !o.lucky) { xp *= gf.x; if (xpFull) xpFull *= gf.x; }
      }
    }
    // the game's own Dashboard numbers for this task (exact XP incl. all bonuses; kills show Slay XP), when seen
    const dq = dash.queue && dash.queue[`${p.verb}|${p.what.toLowerCase()}|${p.qty}`];
    const gameNote = '';
    if (dq && dq.out && !note) note = 'Out of materials (game says) — scrap only';
    if (dq && dq.out) matShort = 'out';
    const scrollStop = dash.scrolls && Date.now() - dash.scrolls.t < 864e5 && dash.scrolls.list.some(sc => sc.wps.some(w => w.toLowerCase() === node.name.toLowerCase()));
    // quest step: this task finishes one step, so it earns a share of the quest's reward XP and credits
    // (reward ÷ steps still left, including this one). The last step gets the whole remaining reward.
    const qs = (o.quests || []).map(e => {
      const qq = QBYNAME[e.k], left = Math.max(1, e.m - e.n + 1), r = { k: e.k, name: e.name, n: e.n, m: e.m, future: e.future, xp: 0, lump: 0, note: '' };
      if (qq) {
        r.xp = sum(qq.xp) / left;
        r.lump = (Object.entries(qq.xp).reduce((a, [sk2, v]) => a + weightOf(sk2) * v, 0) + qq.cr * cfg.creditValue) / left;
        r.note = `Quest reward share: +${k(r.xp)} XP${qq.cr ? ` and ${Math.round(qq.cr / left)} credits` : ''} (${left === 1 ? 'last step — finishes the quest' : `1 of ${left} steps left`}; full reward ${k(sum(qq.xp))} XP)`;
      }
      return r;
    });
    let wxp = low ? 0 : (p.verb === 'kill' ? xp + weightOf('slay') * slay : weightOf(skill) * xp) + bonus;
    // 1.19: tier focus. Higher tiers already pay more per action (about +40% XP per tier); on top of that each tier
    // under the best you can do counts cfg.tierFocus % less, so the plan leans to your top tiers (never below half).
    const tGap = luckyGap(skill, p.verb === 'kill' ? mobTier(p.what) : tierN, levels);
    // 1.20: focus skills lean much harder to their top tiers (cfg.focusTierFocus % per tier under your best, floor 0.3)
    const fSk = isFocus(p.verb === 'kill' ? 'slay' : skill), tfPct = fSk ? Math.max(cfg.tierFocus || 0, cfg.focusTierFocus ?? 15) : cfg.tierFocus;
    const tierF = tfPct > 0 && tGap ? Math.max(fSk ? 0.3 : 0.5, 1 - tGap * tfPct / 100) : 1;
    wxp *= tierF;
    // 1.17: your Slay pair (two monsters next to each other): extra drop chance and more items, so worth more
    const paired = p.verb === 'kill' && (cfg.slayPair || []).includes(p.what.toLowerCase());
    if (paired && !low) { wxp *= 1 + (cfg.pairBoost || 0) / 100; colNote = `Slay pair +${cfg.pairBoost || 0}%` + (colNote ? ' · ' + colNote : ''); }
    if (foodLow && (skill === 'fish' || skill === 'cook')) { wxp *= cfg.restockBoost; if (!note) note = `Bank food is low (${bf}) — this restocks it`; }
    const matF = xpFull ? xp / xpFull : 1, wxpFull = matF > 0 ? wxp / matF : wxp;
    const bk = bankLegs(skill, p.qty, node, travel);
    // 1.17: a lucky task within cfg.luckyTiers tiers of the best you can do in that skill is always picked
    const lGap = o.lucky ? luckyGap(skill, p.verb === 'kill' ? mobTier(p.what) : tierN, levels) : null;
    const lTier = p.verb === 'kill' ? (p.tier !== null && p.tier !== undefined ? p.tier : mobTier(p.what)) : tierN;
    const lRule = cfg.luckyMinTier > 0 ? (lTier !== null && lTier !== undefined && lTier >= cfg.luckyMinTier)   // phone 2.0: lucky at T4+ is always picked
      : (cfg.luckyTiers > 0 && lGap !== null && lGap <= cfg.luckyTiers);
    const autoLucky = !!(o.lucky && lRule && !(p.verb === 'kill' && (cfg.combat === false || foodLow)));
    return { label: o.name, gameUsed, autoLucky, luckyGap: lGap, tierGap: tGap, tierF, src: o, rowSig: o.rowSig, node, secs, perUnit, qty: p.qty, xp, slayXp: slay, wxp,
      bankSecs: bk.secs, bankTrips: bk.loads, end: bk.end, via: bk.via, bankWalks: bk.walks, lucky: o.lucky, quest: qs.some(e => !e.future), low, skill, note, colNote, colMiss, matShort, qxp: 0, qNote: '', lump: 0,
      xpFull: xpFull === null ? xp : xpFull, wxpFull, matIn, paired, matOut, matHave, foodUse, foodOut, cal: !!cf, exact, tier: tierN, lTier,
      scT: p.tier || 0, scN: skill === 'bard' ? p.qty * bardRate(p.tier || 0) * (o.lucky ? 2 : 1) : skill === 'discover' ? p.qty * stepRate() : 0,
      gameNote, scrollStop, qs: qs.length ? qs : null, qLive: null, qLives: [], qk: null, qn: null, qm: null, qName: null };   // qLive, qk… are filled by markQuests once there's a plan
  }

  // 1.16: bank walking for one task. L = loads (one per full inventory). Each load but the last needs a round trip
  // to the nearest bank (2 walks); the last load needs one more walk only if the task ends with a deposit. That walk
  // isn't wasted: the next leg starts from the bank, and walks to other towns pass through it anyway.
  // Processing picks its materials up at the bank on the way in (via), so its first load costs no extra walk.
  const BANK_BY_IDX = Object.values(WORLD.nodes).filter(n => n.t === 'B').reduce((m, n) => { m[n.b] = n; return m; }, {});
  function bankLegs(skill, qty, node, travel) {
    if (NO_BANK.includes(skill)) return { secs: 0, loads: 0, walks: 0, end: null, via: null };
    const L = Math.max(1, Math.ceil(qty / Math.max(1, cfg.invSlots || 36))), bm = bankModel();
    const bn = BANK_BY_IDX[node.b], away = bn && bn !== node && node.w > 0;
    const walks = 2 * (L - 1) + (bm.end ? 1 : 0);
    return { secs: walks * node.w / travel.speed, loads: L, walks, end: away && bm.end ? bn : null, via: away && bm.proc && PAIR[skill] ? bn : null };
  }
  // where banking tasks end / where processing starts: learned from your own walks (Stats → Model), else assumed
  function bankModel() {
    const r = (track && track.route) || {}, e = r.endBank || { y: 0, n: 0 }, pr = r.procBank || { y: 0, n: 0 };
    const pick = (mode, o, dflt) => (mode === 'bank' ? true : mode === 'spot' ? false : o.y + o.n >= 3 ? o.y >= o.n : dflt);
    return { end: pick(cfg.bankEnd, e, true), proc: pick(cfg.bankEnd, pr, true), learnedEnd: e.y + e.n >= 3, learnedProc: pr.y + pr.n >= 3, e, pr };
  }

  // 1.18: which rows to park below the New Tasks bar and which parked rows to bring back up
  // 2.1.1: per quest entry. 'now' = the step you're on, or every step before it is in this queue; 'next' = the one right after
  // that; 'late' = further off (never suggested); null = already done.
  function questReach(e, ptr, have) {
    let p = ptr[e.k] !== undefined ? ptr[e.k] : (e.future ? undefined : e.n);
    if (p === undefined) return 'late';
    if (e.n < p) return null;
    while (have.has(e.k + '#' + p)) p++;
    return e.n <= p ? 'now' : e.n === p + 1 ? 'next' : 'late';
  }
  // 1.20: parking is only a SUGGESTION. Rows above the New Tasks bar are always planned as they are (a quest option
  // that can't pay yet just earns no quest reward); rows below it never run, so they stay out of the plan until you
  // move them up yourself. Never suggest parking a step that's already in the queue or already parked, and keep at
  // most one parked row per quest — a second copy of the same quest or step is wasted space.
  function parkPlan(allSlots, ptr, current) {
    const out = { run: [], park: [], parked: [], unpark: [], bar: !!(lastQueue && lastQueue.bar) };
    out.run = allSlots.filter(sl => !sl[0].parked);
    const down = allSlots.filter(sl => sl[0].parked);
    if (cfg.parking === false) { out.parked = down.map(sl => ({ slot: sl, opt: null, why: 'Parked below New Tasks' })); return out; }
    const stepsIn = rows => { const h = new Set(); rows.forEach(sl => sl.forEach(x => (x.qs || []).forEach(e => { if (!e.off) h.add(e.k + '#' + e.n); }))); return h; };
    const qOpt = (sl, rows) => {   // the row's quest option and whether it can pay, given the steps in the OTHER rows
      const h = stepsIn(rows.filter(o => o !== sl));
      let best = null;
      const rank = { now: 0, next: 1, late: 2 };
      for (const x of sl) for (const e of x.qs || []) { if (e.off) continue; const w = questReach(e, ptr, h); if (w === null) continue; if (!best || rank[w] < rank[best.w] || (w === best.w && e.n < best.e.n)) best = { x, e, w, r: w === 'now' }; }
      return best;
    };
    const qn = e => `${e.name} step ${e.n}/${e.m}`;
    const runSteps = stepsIn(out.run), heldStep = new Set(), heldQuest = new Set();
    ((current && current.quests) || []).forEach(e => { if (!e.future) runSteps.add(e.k + '#' + e.n); });
    // rows already below the bar: one per quest; extras (same quest or a step that's already above the bar) are flagged
    const stepOf = sl => { const qo = qOpt(sl, out.run); return qo ? qo.e.n : 99; };
    for (const sl of down.slice().sort((a, b) => stepOf(a) - stepOf(b))) {
      const qo = qOpt(sl, out.run);
      if (!qo) { out.parked.push({ slot: sl, opt: null, why: 'Parked below New Tasks — nothing in it is waiting for a quest step' }); continue; }
      const key = qo.e.k + '#' + qo.e.n;
      if (runSteps.has(key) || heldStep.has(key)) { out.parked.push({ slot: sl, opt: qo.x, extra: true, why: `Extra copy: ${qn(qo.e)} is already in your queue — no need to keep this one parked` }); continue; }
      if (heldQuest.has(qo.e.k)) { out.parked.push({ slot: sl, opt: qo.x, extra: true, why: `Extra: another parked row already holds ${qo.e.name} — one parked row per quest is enough` }); continue; }
      heldStep.add(key); heldQuest.add(qo.e.k);
      if (qo.r) out.unpark.push({ slot: sl, opt: qo.x, why: `Suggestion: ${qn(qo.e)} can be done now — drag it above New Tasks if you want it` });
      else out.parked.push({ slot: sl, opt: qo.x, why: `Waiting: ${qn(qo.e)} (you're on step ${ptr[qo.e.k] || '?'})` });
    }
    // rows above the bar whose quest option can't pay yet: suggest parking the nearest step per quest, once
    const cands = [];
    for (const sl of out.run) { const qo = qOpt(sl, out.run); if (qo && qo.w === 'next') cands.push({ sl, qo }); }
    cands.sort((a, b) => a.qo.e.n - b.qo.e.n);
    for (const { sl, qo } of cands) {
      const key = qo.e.k + '#' + qo.e.n;
      if (heldStep.has(key) || heldQuest.has(qo.e.k)) continue;   // already parked (same step or same quest)
      heldStep.add(key); heldQuest.add(qo.e.k);
      out.park.push({ slot: sl, opt: qo.x, why: `Suggestion: ${qn(qo.e)} — you're on step ${ptr[qo.e.k] || '?'}. You could pick it and park it below New Tasks until the steps before it are done. Not required: the plan still counts this row as it is.` });
    }
    return out;
  }

  // 2.1.2: the plan maximises XP per hour over the whole queue, so a short, poor task could beat a long, good one in the
  // same row whenever the good one looked about average. If another option in the row pays clearly more per hour (walk
  // there and back included) AND clearly more in total, the poor one is out. Quest steps and lucky tasks are never dropped,
  // and Bard/Discover, tasks short on materials or fights without enough food never push another option out.
  function dropPoor(sl, slots, travel, foodNow, keepQ) {
    sl.forEach(x => { x.poorTo = null; });
    if (sl.length < 2) return sl;
    const near = x => { let m = Infinity; for (const s2 of slots) if (s2[0].rowSig !== sl[0].rowSig) for (const y of s2) m = Math.min(m, P.leg(travel, y.node, x)); return Number.isFinite(m) ? 2 * m : 0; };
    const val = x => x.wxp, rate = x => x.wxp / Math.max(1, x.secs + x.bankSecs + near(x));
    const strong = sl.filter(y => !y.low && !y.matShort && y.skill !== 'bard' && y.skill !== 'discover' && !(y.foodUse && foodNow !== null && foodNow !== undefined && y.foodUse > foodNow));
    const out = sl.filter(x => { if (x.lucky || keepQ(x)) return true; const y = strong.find(z => z !== x && rate(z) >= 1.5 * rate(x) && val(z) >= 2 * val(x)); if (y) x.poorTo = y; return !y; });
    return out.length ? out : sl;
  }

  // Match each plan step to the live queue. Identical slots are interchangeable, so a step prefers the
  // matching row that's already in its target position.
  // 2.4: Slay tasks at the same spot (or a few steps apart) can run in any order for the same XP, so keep them the way they
  // already sit in the queue instead of asking for the biggest first. Different steps of one quest keep their order.
  const NEAR_SECS = 20, NEAR_TOTAL = 30;
  function settleOrder(plan, rows) {
    const ord = plan.chosen.order, T = plan.travel, kill = o => o.skill === 'kill';
    if (!T || !plan.start) return;
    const used = new Set(), at = new Map();
    ord.forEach(st => { const r = rows.find(x => x.sig === st.rowSig && !used.has(x)); if (r) { used.add(r); at.set(st, r.pos); } });
    const walk = o2 => o2.reduce((a, o, i) => a + P.leg(T, i ? P.endOf(o2[i - 1]) : plan.start, o), 0);
    const tidy = (a, b, extra) => {   // steps a..b-1 in queue order, if that's (nearly) free
      const g = ord.slice(a, b); if (g.length < 2 || g.some(o => !at.has(o))) return true;
      if (g.some((x, i) => x.qk && g.some((y, j) => j > i && y.qk === x.qk && y.qn !== x.qn))) return false;
      const g2 = g.slice().sort((x, y) => at.get(x) - at.get(y)); if (g2.every((x, i) => x === g[i])) return true;
      const next = ord.slice(0, a).concat(g2, ord.slice(b)), d = walk(next) - walk(ord);
      if (d > extra) return false;
      ord.splice(a, b - a, ...g2); plan.chosen.walk += d; return true;
    };
    const runs = near => {
      const out = []; let a = 0;
      for (let i = 1; i <= ord.length; i++) if (i === ord.length || !(kill(ord[i]) && kill(ord[i - 1]) && near(ord[i - 1], ord[i]))) { if (i - a > 1) out.push([a, i]); a = i; }
      return out;
    };
    for (const [a, b] of runs((x, y) => x.node === y.node)) tidy(a, b, 1);
    for (const [a, b] of runs((x, y) => T.T(x.node, y.node) <= NEAR_SECS)) tidy(a, b, NEAR_TOTAL);
  }
  function assign(plan, q) {
    if (!plan) return null;
    const rows = q.slots.map((opts, i) => ({ opts, pos: i + 1, sig: opts[0].rowSig }));
    try { settleOrder(plan, rows); } catch (e) { /* keep the plan's own order */ }
    const used = new Set();
    return plan.chosen.order.map((st, k) => {
      const cands = rows.filter(r => r.sig === st.rowSig && !used.has(r));
      const row = cands.find(r => r.pos === k + 1) || cands[0];
      if (!row) return null;
      used.add(row);
      const o = row.opts.find(x => optKey(x) === optKey(st.src)) || (row.opts.find(x => x.pos === st.src.pos) || row.opts[0]);
      return { o, pos: row.pos, row: row.opts, done: !!o.selected && row.pos === k + 1 };
    });
  }

  // ---------- combat speed measurement (reads the kill counter) ----------
  function trackKills(cur) {
    if (!cur) return;
    const p = parseName(cur.name);
    if (!p || p.verb !== 'kill') { killTrack = null; return; }
    const done = num(cur.qtyNow || '');
    if (!Number.isFinite(done)) return;
    const now = Date.now();
    if (!killTrack || killTrack.name !== cur.name || done < killTrack.done) { killTrack = { name: cur.name, done, t: now }; return; }
    const dk = done - killTrack.done, dt = (now - killTrack.t) / 1000;
    if (dk >= 3 && dt >= 45) {
      const mb = DATA.mob[p.what.toLowerCase()];
      if (mb && mb.life) {
        const sph = dt / (dk * mb.life);
        if (sph > 0.05 && sph < 5) { cfg.secPerHp = +(0.7 * cfg.secPerHp + 0.3 * sph).toFixed(3); store.save(); }
      }
      killTrack = { name: cur.name, done, t: now };
    }
  }

  // ---------- XP tracker, monster stats, session log ----------
  const newSession = () => ({ started: Date.now(), lastSeen: Date.now(), active: {}, gained: {}, prev: {}, lvl0: {}, lvlNow: {},
    walkSecs: 0, idleSecs: 0, lastT: Date.now(), lastProg: null, lastProgT: 0, idleSince: null, cur: null, walk: null, lastNode: null });
  const bucketOf = s => (s === 'slay' || COMBAT.includes(s) ? 'slay' : s);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const snapKey = () => `Slay ×${cfg.slayWeight}${(cfg.focusSet || []).length ? ' · focus ' + cfg.focusSet.join('+') : ''}`;
  function trackCredits(q) {
    if (q.credits === null || q.credits === undefined || !Number.isFinite(q.credits)) return;
    if (sess.credLast === null || sess.credLast === undefined) { sess.credLast = q.credits; return; }
    const d = q.credits - sess.credLast;
    if (Math.abs(d) > 1000) { sess.credLast = q.credits; return; }
    if (d > 0) sess.credEarned = (sess.credEarned || 0) + d; else if (d < 0) sess.credSpent = (sess.credSpent || 0) - d;
    sess.credLast = q.credits;
  }
  function archiveSession() {
    if (!sess || sum(sess.gained) <= 0) return;
    const levels = Object.entries(sess.lvlNow).filter(([s, l]) => sess.lvl0[s] && l > sess.lvl0[s]).map(([s, l]) => ({ s, from: sess.lvl0[s], to: l }));
    const top = Object.entries(sess.gained).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s, g]) => ({ s, g: Math.round(g) }));
    log.unshift({ start: sess.started, end: sess.lastSeen, active: Math.round(sum(sess.active)), walking: Math.round(sess.walkSecs), idle: Math.round(sess.idleSecs),
      xp: Math.round(sum(sess.gained)), levels, top, cred: { e: sess.credEarned || 0, s: sess.credSpent || 0 }, snap: snapKey(), away: sess.away ? Math.round(sum(sess.away.xp)) : 0, lk: lkSum(), ex: Math.round(sum(sess.extra || {})) });
    log = log.slice(0, 60); store.saveLog();
  }
  function trackXP(q, skills, status) {
    const now = Date.now();
    // Chrome slows background tabs to about one check a minute, so allow gaps up to 90 s. A longer gap means the
    // tab was closed, asleep or frozen: XP from that gap is "while you were away" and stays out of your XP/hr rates.
    const gap = (now - sess.lastT) / 1000, awayTick = gap > 90; sess.lastGap = gap;
    const dt = Math.min(90, gap); sess.lastT = now; sess.lastSeen = now;
    const cur = q.current && parseName(q.current.name);
    const prog = q.current ? q.current.name + '#' + q.current.qtyNow : null;
    if (prog !== sess.lastProg) { sess.lastProg = prog; sess.lastProgT = now; }
    // 1.17: in a raid (Dungeon = Delve XP, Fortress = Fortify XP) the queue task sits still, so that used to look
    // like idling. Delve/Fortify XP going up means you're raiding: count it as working, for 2.5 min after the last gain.
    if (!awayTick && warmTicks > 3) {
      const hit = RAID_SK.find(s => { const v = skills[s], b = sess.prev[s]; return v && b && v.xp !== null && b.xp !== null && v.xp > b.xp && v.lvl >= b.lvl && v.xp - b.xp < 25000; });
      if (hit) { const was = sess.raid && sess.raid.until > now; sess.raid = { s: hit, t0: was ? sess.raid.t0 : now, xp: was ? sess.raid.xp || 0 : 0, secs: was ? sess.raid.secs || 0 : 0, until: now + 150000 }; }
    }
    const raiding = !awayTick && !!(sess.raid && sess.raid.until > now);
    if (!raiding && sess.raid && sess.raid.until <= now) { sess.lastRaid = { s: sess.raid.s, xp: sess.raid.xp, secs: sess.raid.secs, end: sess.raid.until - 150000 }; sess.raid = null; }
    const active = !awayTick && (raiding || (!!cur && !status.walking && now - sess.lastProgT < 90000));
    sess.tickGain = {}; sess.lastDt = active ? dt : 0;
    // 2.7: lucky time and XP are also added up on their own, so the rates can leave them out. XP the running task can't have
    // earned (Alms donations, crafting, quest rewards, lamps, barter panel) goes to sess.extra and never into XP/hr.
    const lkTask = !raiding && !!(cur && q.current.lucky), LK = sess.lk || (sess.lk = { gained: {}, active: {} }), EX = sess.extra || (sess.extra = {});
    // the last look's task counts too: its final XP can arrive just after the next one has started
    const by = (v, s) => !!v && (v === 'kill' ? s === 'slay' || COMBAT.includes(s) : s === v), was = sess.verb0, earns = s => s === 'luck' || (raiding && RAID_SK.includes(s)) || by(cur && cur.verb, s) || by(was, s);
    sess.verb0 = cur ? cur.verb : null;
    const lump = (s, d) => {   // the task's own skill jumped far more than the units done since the last look explain
      const r = sess.task, at = cur && num(q.current.qtyNow || ''); if (raiding || !cur || s !== cur.verb || !r || r.name !== q.current.name || !(r.xu > 0) || !(at >= r.last)) return 0;
      const du = at - r.last, per = r.last > r.p0 && r.xp > 0 ? r.xp / (r.last - r.p0) : r.xu * 1.5;
      return d > 4 * r.xu * (du + 2) ? Math.max(0, d - Math.round(per * du)) : 0;
    };
    if (awayTick) { /* time away isn't counted as working, walking or idle */ } else if (raiding) { sess.active[sess.raid.s] = (sess.active[sess.raid.s] || 0) + dt; sess.raid.secs += dt; }
    else if (active) { const b = cur.verb === 'kill' ? 'slay' : cur.verb; sess.active[b] = (sess.active[b] || 0) + dt; if (lkTask) LK.active[b] = (LK.active[b] || 0) + dt; }
    else if (status.walking) sess.walkSecs += dt; else sess.idleSecs += dt;
    let slayD = 0, combatD = 0;
    // Right after the page (re)loads the game briefly shows placeholder skills (level 1, 0 XP) before your real
    // numbers arrive. Wait until the readings have been steady for 3 ticks before counting anything.
    const known = Object.values(skills).filter(v => v.xp !== null);
    const fake = known.length < 5 || known.filter(v => v.lvl <= 1 && !v.xp).length > known.length / 2;
    const sig = known.map(v => v.lvl).join(',');
    if (fake) { warmTicks = 0; warmSig = null; }
    else if (sig !== warmSig) { warmSig = sig; warmTicks = Math.min(warmTicks, 1) + 1; }   // levels still settling
    else warmTicks++;
    const warm = !fake && warmTicks > 3;
    for (const [s, v] of Object.entries(skills)) {
      if (v.xp === null || fake) continue;
      const before = sess.prev[s];
      sess.prev[s] = { xp: v.xp, lvl: v.lvl };
      if (!warm) continue;
      if (!(s in sess.lvl0)) sess.lvl0[s] = v.lvl;
      sess.lvlNow[s] = v.lvl;
      if (!before || before.xp === null) continue;
      let d = v.xp - before.xp;   // the tooltip shows TOTAL XP (e.g. 49,359 / 50,848), so a level-up needs no adjustment
      if (awayTick) { if (d > 0 && v.lvl >= before.lvl && d < 5e7) addAway(s, d, before.lvl, v.lvl, now - gap * 1000); continue; }
      if (v.lvl < before.lvl || v.lvl - before.lvl > 1 || d > 25000) continue;  // a jump like that is a reload/resync, not real XP
      if (d > 0) { const x = earns(s) ? (active ? lump(s, d) : 0) : d; if (x) { EX[s] = (EX[s] || 0) + x; d -= x; } }
      if (d > 0 && active) {
        if (lkTask) LK.gained[s] = (LK.gained[s] || 0) + d;
        sess.gained[s] = (sess.gained[s] || 0) + d; sess.tickGain[s] = d;
        if (raiding && RAID_SK.includes(s)) sess.raid.xp += d;
        if (s === 'slay') slayD += d; else if (COMBAT.includes(s)) combatD += d;
      }
    }
    if (awayTick && warm) reportAway();
    // first steady reading after the page loads: compare with what was saved last time you were here
    if (warm && awayBase && !awayBase.done) catchUp(skills, q);
    // per-monster stats (kept across sessions)
    if (awayTick) sess.killRef = null;
    else if (cur && cur.verb === 'kill' && !raiding) {
      const key = cur.what.toLowerCase(), done = num(q.current.qtyNow || '');
      const ms = mobStats[key] || (mobStats[key] = { name: cur.what, kills: 0, secs: 0, slay: 0, combat: 0 });
      const st = lkTask ? ms.lk || (ms.lk = { kills: 0, secs: 0, slay: 0, combat: 0 }) : ms;
      if (sess.killRef && sess.killRef.name === q.current.name && !!sess.killRef.lk === lkTask && Number.isFinite(done) && done >= sess.killRef.done) st.kills += done - sess.killRef.done;
      if (active && warm) { st.secs += dt; st.slay += slayD; st.combat += combatD; }
      sess.killRef = { name: q.current.name, done, lk: lkTask };
    } else sess.killRef = null;
    // current task timing (for the HUD)
    if (q.current) {
      const p = cur, done = num(q.current.qtyNow || '');
      if (!sess.cur || sess.cur.name !== q.current.name || done < sess.cur.p0) sess.cur = { name: q.current.name, t0: now, p0: done, activeT: 0 };
      if (active && !raiding) sess.cur.activeT += dt;
      sess.cur.done = done; sess.cur.qty = p ? p.qty : null;
    } else sess.cur = null;
    sess.activeNow = active; sess.walkingNow = status.walking && !raiding; sess.raidingNow = raiding;
    store.saveSession();
  }
  function addAway(s, d, from, to, t0) {
    const a = sess.away && sess.away.open ? sess.away : (sess.away = { open: true, t0: t0 || Date.now(), t1: Date.now(), xp: {}, lv: {}, bank: null, col: [], cred: 0 });
    a.xp[s] = (a.xp[s] || 0) + d; a.t1 = Date.now(); a.t0 = Math.min(a.t0, t0 || a.t0);
    if (to > from) a.lv[s] = [a.lv[s] ? a.lv[s][0] : from, to];
  }
  function catchUp(skills, q) {
    awayBase.done = true;
    for (const [s, v] of Object.entries(skills)) {
      const b = awayBase.prev && awayBase.prev[s];
      if (!(b && b.xp !== null && v.xp !== null && v.xp > b.xp && v.lvl >= b.lvl && v.xp - b.xp < 5e7)) continue;
      if (!b.xp && b.lvl <= 1) continue;                    // saved while the game still showed placeholders
      const hrs = Math.max(0.05, (Date.now() - awayBase.t) / 3600e3);
      if ((v.xp - b.xp) / hrs > 60000) continue;            // faster than anyone can earn: a resync, not real XP
      if (Date.now() - awayBase.t < 120000) { if (v.lvl - b.lvl <= 1 && v.xp - b.xp < 25000) sess.gained[s] = (sess.gained[s] || 0) + (v.xp - b.xp); }   // quick refresh: count it normally
      else addAway(s, v.xp - b.xp, b.lvl, v.lvl, awayBase.t);
    }
    try {
      const nowF = readFood();
      for (const [id, n] of Object.entries(nowF)) { const was = awayBase.food && awayBase.food[id]; if (was !== undefined && was > n && sess.away && sess.away.open) eat(id, was - n, null, true); }
      if (Object.keys(nowF).length) store.saveFood();
    } catch (e) { /* ignore */ }
    if (q && q.credits !== null && q.credits !== undefined && awayBase.credits !== null && awayBase.credits !== undefined && q.credits !== awayBase.credits && sess.away) sess.away.cred += q.credits - awayBase.credits;
    reportAway();
  }
  function reportAway() {
    const a = sess.away; if (!a || !a.open) return;
    const tot = sum(a.xp); if (tot < 1) return;
    const lv = Object.entries(a.lv).map(([s, [f, t]]) => `${cap(s)} ${f}→${t}`);
    alertOnce('away|' + a.t0, 'Welcome back', `While you were away (${dur((a.t1 - a.t0) / 1000)}): +${k(tot)} XP${lv.length ? ' · ' + lv.join(', ') : ''}. Details on the XP tab.`);
    lastQueueSig = '';   // re-plan from where you are now
  }
  function awayHtml() {
    const a = sess.away; if (!a || !a.open || sum(a.xp) < 1) return '';
    const top = Object.entries(a.xp).sort((x, y) => y[1] - x[1]);
    return `<div class="logc" style="border-left:3px solid #8fd0ff"><div class="row"><b>While you were away</b><span class="m">${dur((a.t1 - a.t0) / 1000)}</span><span style="flex:1"></span><button class="x" id="awayOk" title="Dismiss">✕</button></div>
      <div class="m">+${k(sum(a.xp))} XP: ${top.slice(0, 6).map(([s, x]) => `${cap(s)} ${k(x)}`).join(', ')}</div>
      ${Object.keys(a.lv).length ? `<div class="m">Levels: ${Object.entries(a.lv).map(([s, [f, t]]) => `${icon(s)}${cap(s)} ${f}→${t}`).join(' · ')}</div>` : ''}
      ${a.bank === null || a.bank === undefined ? '<div class="m">Open your bank to see what came in.</div>' : a.bank.length ? `<div class="m">Bank: ${a.bank.slice(0, 8).map(x => `${x.d > 0 ? '+' : ''}${x.d.toLocaleString()} ${esc(x.n)}`).join(', ')}</div>` : ''}
      ${a.col && a.col.length ? `<div class="m col">Collection: ${a.col.map(esc).join(', ')}</div>` : ''}
      ${a.food && Object.keys(a.food).length ? `<div class="m">Ate: ${Object.entries(a.food).map(([id, n]) => `${n.toLocaleString()} ${esc(nameOf(id))}`).join(', ')}</div>` : ''}
      ${a.cred ? `<div class="m">Reroll credits: ${a.cred > 0 ? '+' : ''}${a.cred}</div>` : ''}
      <div class="alt">Away XP isn't mixed into your XP/hr rates, since there's no way to tell walking from working while nobody was watching.</div></div>`;
  }
  // 2.7: XP/hr from normal tasks once there are 5+ minutes of them (e = a session: active, xp, lk {a: secs, x: XP})
  const lkSum = () => ({ a: Math.round(sum((sess.lk || {}).active || {})), x: Math.round(sum((sess.lk || {}).gained || {})) });
  const stdRate = e => { const L = e.lk || { a: 0, x: 0 }, a = e.active - L.a; return a > 300 && L.a > 0 ? (e.xp - L.x) / a * 3600 : e.xp / Math.max(1, e.active) * 3600; };
  function skillRows(skills) {
    const totalActive = sum(sess.active);
    return Object.entries(sess.gained).filter(([, g]) => g > 0).map(([s, g]) => {
      let t = s === 'luck' ? totalActive : (sess.active[bucketOf(s)] || 0);
      if (t < 30) t = totalActive;
      const LA = (sess.lk || {}).active || {}, lt = s === 'luck' || !(sess.active[bucketOf(s)] >= 30) ? sum(LA) : LA[bucketOf(s)] || 0, lg = ((sess.lk || {}).gained || {})[s] || 0;
      const only = lt > 0 && t - lt < 60, rate = t > 0 ? (lt > 0 && !only ? (g - lg) / (t - lt) : g / t) * 3600 : 0;   // without the lucky tasks
      const sk = skills[s];
      const toNext = sk && sk.xp !== null && XP_TABLE[sk.lvl + 1] ? XP_TABLE[sk.lvl + 1] - sk.xp : null;
      return { s, g, t, rate, only, lvl: sk ? sk.lvl : null, lvl0: sess.lvl0[s], toNext, eta: rate > 0 && toNext !== null ? toNext / rate * 3600 : null };
    }).sort((a, b) => b.g - a.g);
  }

  // ---------- food & potions ----------
  // Reads the food/potion icons that are NOT in the bank (your food slot / supplies). When a count goes down,
  // that's food eaten; when it goes up, you restocked.
  function readFood() {
    const out = {};
    if (!DATA || !DATA.food) return out;
    const roots = [...document.querySelectorAll('#bag-panel, #equipment-panel, [class*="food-slot" i], [class*="consumable" i]')];
    const list = roots.length ? roots.flatMap(r => itemSlots(r)) : itemSlots();
    for (const { id, slot } of list) {
      if (!DATA.food[id]) continue;
      if ((bankBox && bankBox.contains(slot)) || slot.closest('.tab-content') || slot.closest(NOT_BANK_SEL)) continue;
      const q = itemQty(slot); if (q === null) continue;
      out[id] = Math.max(out[id] || 0, q);
    }
    return out;
  }
  function eat(id, d, mobKey, away) {
    if (away) { if (sess.away && sess.away.open) { sess.away.food = sess.away.food || {}; sess.away.food[id] = (sess.away.food[id] || 0) + d; } }
    else { sess.food = sess.food || {}; sess.food[id] = (sess.food[id] || 0) + d; }
    food.all[id] = (food.all[id] || 0) + d;
    if (mobKey && !away) { const m = food.byMob[mobKey] || (food.byMob[mobKey] = {}); m[id] = (m[id] || 0) + d; }
  }
  function trackFood(q, awayTick) {
    const cur = q.current && parseName(q.current.name);
    const mobKey = cur && cur.verb === 'kill' && !sess.raidingNow ? cur.what.toLowerCase() : null;
    let ch = false;
    const diff = (now, prev, ok) => { for (const [id, n] of Object.entries(now)) { const d = (prev[id] || 0) - n; if (id in prev && d > 0 && d < 500 && ok) { eat(id, d, mobKey, awayTick); ch = true; } } };
    const now = readFood(), prev = sess.foodQty || {};
    diff(now, prev, !!mobKey);
    sess.foodQty = { ...prev, ...now };
    // no food slot on the page: the game may eat straight from the bank, so watch cooked food there while fighting
    if (!Object.keys(now).length && bank.items && Date.now() - bank.t < 15000) {
      const bf = {}; for (const [id, n] of Object.entries(bank.items)) if (DATA.food[id]) bf[id] = n;
      diff(bf, sess.foodBankQty || {}, !!mobKey);
      if (Object.keys(bf).length) sess.foodSeen = Date.now();
      sess.foodBankQty = bf;
    }
    sess.foodSeen = Object.keys(now).length ? Date.now() : sess.foodSeen;
    if (ch) store.saveFood();
    // low food warning while fighting
    const left = Object.entries(now).filter(([id]) => DATA.food[id].kind === 'food').reduce((a, [, n]) => a + n, 0);
    if (Object.keys(now).some(id => DATA.food[id].kind === 'food')) {
      if (left > (sess.foodLeft || 0)) sess.foodRefill = Date.now();
      sess.foodLeft = left;
      if (mobKey && cfg.lowFood > 0 && left <= cfg.lowFood) alertOnce('lowfood|' + (sess.foodRefill || 0), 'Food running low', `${left} food left — restock before you run out mid-fight.`);
    }
  }
  const nameOf = id => (DATA && (DATA.itemName[id] || DATA.prettify(id))) || id;
  function foodHtml() {
    const S = sess.food || {}, A = food.all || {};
    const ids = Object.keys(A).filter(id => A[id] > 0).sort((a, b) => (S[b] || 0) - (S[a] || 0) || A[b] - A[a]);
    let html = '<div class="sec">Food & potions</div>';
    if (!ids.length) {
      const seen = sess.foodSeen && Date.now() - sess.foodSeen < 600000;
      return html + `<div class="m">${seen ? 'Watching your food — nothing eaten yet this session.' : 'Can\'t see your food yet. Open the screen that shows your food/supplies once. If this stays empty, press "Copy page info" on the Log tab and send it to Claude.'}</div>`;
    }
    const heal = id => (DATA.food[id] && DATA.food[id].heal) || 0;
    const hs = ids.reduce((a, id) => a + (S[id] || 0) * heal(id), 0);
    html += '<table><tr><th>Item</th><th>This session</th><th>All time</th></tr>';
    ids.slice(0, 10).forEach(id => { html += `<tr><td><img src="/assets/icons/items/${esc(id)}.png" alt="">${esc(nameOf(id))}${DATA.food[id] && DATA.food[id].kind === 'potion' ? ' <span class="m">(potion)</span>' : ''}</td><td>${(S[id] || 0).toLocaleString()}</td><td>${A[id].toLocaleString()}</td></tr>`; });
    html += '</table>';
    if (hs) html += `<div class="m">Healed about ${hs.toLocaleString()} HP this session.</div>`;
    const per = Object.entries(food.byMob).map(([mk, f]) => {
      const st = mobStats[mk]; const n = sum(f); if (allKills(st) < 5 || !n) return null;
      const top = Object.entries(f).sort((a, b) => b[1] - a[1])[0];
      return { name: st.name, perKill: n / allKills(st), top: nameOf(top[0]) };
    }).filter(Boolean).sort((a, b) => b.perKill - a.perKill);
    if (per.length) html += '<div class="m" style="margin-top:4px"><b style="color:var(--l1)">Food per kill</b> (hungriest first): ' + per.slice(0, 6).map(x => `${esc(x.name)} ${x.perKill.toFixed(2)} (${esc(x.top)})`).join(' · ') + '</div>';
    return html;
  }

  // ---------- level unlocks ----------
  const actRate = (s, a, lvl, vig) => { // XP/hr while working one activity (no walking)
    const t = Math.max(2, 10 - (lvl - 1) * 0.01 - 0.005 * ((vig || 1) + 1));
    const sr = Math.min(1, 0.70 + (lvl - a.req) / 100);
    return (sr * a.xp + (1 - sr) * a.fail) / t * 3600;
  };
  // 1.17: tiers for the lucky rule. Skilling: the task's [T#] vs the best tier your level unlocks.
  // Slay: monster tier from its name (Feeble 1 … Ancient 5) vs the best monster tier your Slay level unlocks.
  const MOB_TIER = { feeble: 1, dire: 2, savage: 3, fell: 4, ancient: 5 };
  const mobTier = name => MOB_TIER[(String(name).trim().split(/\s+/)[0] || '').toLowerCase()] ?? null;
  function bestTier(skill, levels) {
    if (skill === 'kill') {
      const L = levels.slay && levels.slay.lvl; if (!L) return null;
      let b = null;
      if (DATA) for (const m of Object.values(DATA.mob)) { const t = m.name && mobTier(m.name); if (t && (m.slayReq || 1) <= L && (b === null || t > b)) b = t; }
      return b !== null ? b : L >= 90 ? 5 : L >= 70 ? 4 : L >= 50 ? 3 : L >= 30 ? 2 : 1;
    }
    const L = levels[skill] && levels[skill].lvl; if (!L) return null;
    const top = bestAct(skill, L);
    if (top && typeof top.a.tier === 'number') return top.a.tier;
    let t = 0; while (t < 10 && tierReq(t + 1) <= L) t++; return t;
  }
  function luckyGap(skill, tier, levels) {
    if (tier === null || tier === undefined) return null;
    const b = bestTier(skill, levels); return b === null ? null : Math.max(0, b - Number(tier));
  }
  function bestAct(s, lvl) {
    const list = ((DATA && DATA.act[s] && DATA.act[s].list) || []).filter(a => a.req <= lvl);
    let best = null; const vig = (lastSkills && lastSkills.vigor && lastSkills.vigor.lvl) || 1;
    for (const a of list) { const r = actRate(s, a, lvl, vig); if (!best || r > best.rate) best = { a, rate: r }; }
    return best;
  }
  function checkUnlocks(skills) {
    if (warmTicks <= 4 || !DATA) return;
    let ch = false;
    for (const [s, v] of Object.entries(skills)) {
      const old = cfg.lvSeen[s];
      if (old && v.lvl > old && v.lvl - old <= 3) {
        let names = [];
        if (s === 'slay') names = Object.values(DATA.mob).filter(m => m.name && m.slayReq > old && m.slayReq <= v.lvl).map(m => m.name);
        else names = ((DATA.act[s] && DATA.act[s].list) || []).filter(a => a.req > old && a.req <= v.lvl).map(a => a.name.replace(/^(\[[^\]]*\]\s*)+/, ''));
        if (names.length) {
          cfg.unlocked = [{ s, lvl: v.lvl, names: names.slice(0, 4), t: Date.now() }, ...cfg.unlocked.filter(u => !(u.s === s && u.lvl === v.lvl))].slice(0, 6);
          alertOnce('unlock|' + s + '|' + v.lvl, `${cap(s)} ${v.lvl} unlocked`, `${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}. The plan now counts these at their higher XP — take them when they show up.`);
        }
      }
      if (old !== v.lvl && v.lvl > 1) { cfg.lvSeen[s] = v.lvl; ch = true; }
    }
    if (ch) store.save();
  }
  // how long until the queue runs dry: what's left of the current task + every queued slot (planned order, with walking)
  function runwaySecs() {
    if (!lastQueue) return null;
    let t = 0;
    if (lastQueue.current) { const e = currentEstimate(lastQueue); if (e && e.secs !== null) t += e.secs; }
    if (lastPlan) t += lastPlan.chosen.work + lastPlan.chosen.walk;
    return lastQueue.current || lastPlan ? t : null;
  }

  // ---------- alerts ----------
  function alertOnce(key, title, message, phoneKind) {
    if (alerted.has(key)) return;
    alerted.add(key);
    if (cfg.sound) beep();
    if (cfg.notify) { try { chrome.runtime.sendMessage({ type: 'swc-notify', title, message }); } catch (e) { /* ignore */ } }
    flash(title + ': ' + message);
    if (phoneKind) phonePush(phoneKind, title, message);
  }
  // 1.22: phone alerts. The Coach posts a short message to YOUR ntfy.sh topic (free phone app) and/or a Discord webhook.
  // Nothing is sent to the game. Only goes out while this Chrome tab is open on the game.
  const lastPhone = {};
  const phoneOn = () => !!((cfg.phoneTopic || '').trim() || (cfg.phoneHook || '').trim());
  function phonePush(kind, title, message) {
    if (!phoneOn()) return;
    const want = { fix: cfg.phoneFix !== false, low: cfg.phoneLow !== false, idle: cfg.phoneIdle !== false, lucky: cfg.phoneLuck !== false, drop: cfg.phoneDrop !== false, ext: cfg.phoneExt !== false, test: true }[kind];
    if (!want) return;
    const now = Date.now(), gap = ['test', 'drop', 'lucky', 'ext'].includes(kind) ? 0 : 5 * 60e3;   // at most one text of each kind every 5 minutes; 2.3: every new item and every new lucky task gets its own
    if (lastPhone[kind] && now - lastPhone[kind] < gap) return;
    lastPhone[kind] = now;
    try {
      chrome.runtime.sendMessage({ type: 'swc-phone', topic: (cfg.phoneTopic || '').trim(), hook: (cfg.phoneHook || '').trim(), title: 'Scapewatch: ' + title, message, high: kind === 'low' || kind === 'idle' || kind === 'ext' }, r => {
        void chrome.runtime.lastError;
        if (kind === 'test') flash(r && r.ok ? 'Test sent — check your phone.' : 'Test failed: ' + ((r && r.err) || 'no answer from the extension'));
      });
    } catch (e) { /* ignore */ }
  }
  // 1.22: "your queue is out of order" text — when rows still need moving/picking for cfg.fixMin minutes straight
  let fixSince = 0;
  function fixSteps() {
    const c = lastPlan.chosen, live = lastLive || [];
    return c.order.map((o, i) => {
      const m = live[i]; if (!m || m.done) return null;
      const bits = [];
      if (m.pos !== i + 1) bits.push(`move ${m.pos}→${i + 1}`);
      if (!m.o.selected) { const sl = lastSlots && lastSlots.find(x => x.includes(o)); const w = sl && whyPick(o, sl); bits.push(`pick ${POS[m.o.pos] || ''}${w && !w.tie ? ` (${w.tag.split(' ')[0]})` : ''}`); }
      return `${i + 1}. ${shortName(o.label)} — ${bits.join(', ')}`;
    }).filter(Boolean);
  }
  function rerollLine() {
    if (!lastPlan) return '';
    const rows = rerollList().filter(r => rerollVerdict(r).v === 'worth').sort((a, b) => b.gain - a.gain)
      .map(r => lastPlan.chosen.order.findIndex(o => o.rowSig === r.sig) + 1).filter(n => n > 0);
    return rows.length ? `\n↻ Worth rerolling: row${rows.length > 1 ? 's' : ''} ${rows.join(', ')}` : '';
  }
  function checkFix() {
    if (!lastPlan || !lastLive) { fixSince = 0; return; }
    const steps = fixSteps();
    if (!steps.length) { fixSince = 0; return; }
    if (!fixSince) fixSince = Date.now();
    if (Date.now() - fixSince < (cfg.fixMin ?? 2) * 60e3) return;
    const key = 'fix|' + lastPlan.chosen.order.map(o => o.label).join('>');
    if (alerted.has(key)) return;
    alerted.add(key);
    phonePush('fix', `Queue needs fixing (${steps.length} row${steps.length > 1 ? 's' : ''})`, steps.slice(0, 6).join('\n') + (steps.length > 6 ? `\n+${steps.length - 6} more` : '') + rerollLine());
  }
  // 1.22: tab title shows time left and rows to fix, so you can see it from the taskbar / Remote Desktop
  let baseTitle = null, ourTitle = null;
  function setTitle() {
    if (document.title !== ourTitle) baseTitle = document.title;
    if (cfg.tabTitle === false) { if (ourTitle !== null && document.title === ourTitle) document.title = baseTitle; ourTitle = null; return; }
    const r = runwaySecs(), todo = (lastLive || []).filter(m => m && !m.done).length;
    const low = r !== null && cfg.runwayWarnMin > 0 && r < cfg.runwayWarnMin * 60;
    const bits = [];
    if (sess && sess.idleSince && Date.now() - sess.idleSince > 30000) bits.push('💤 Idle');
    if (low) bits.push('⚠ Queue ' + dur(r)); else if (r !== null) bits.push('⏱' + dur(r).replace(' ', ''));
    if (todo) bits.push('✎' + todo);
    const t = bits.length ? bits.join(' · ') + ' | ' + (baseTitle || 'Scapewatch') : baseTitle;
    if (t !== null && t !== document.title) document.title = t;
    ourTitle = t;
  }
  // 1.22: actual XP/hr this session (working + walking), to hold up against the plan's estimate
  function actualRate() {
    if (!sess) return null;
    const t = sum(sess.active) + (sess.walkSecs || 0);
    const L = lkSum(); return t - L.a > 600 ? (sum(sess.gained) - L.x) / (t - L.a) * 3600 : t > 600 ? sum(sess.gained) / t * 3600 : null;
  }
  let actx = null;
  function beep() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; g.gain.value = 0.05; o.connect(g); g.connect(actx.destination);
      o.start(); o.stop(actx.currentTime + 0.18);
    } catch (e) { /* audio blocked until the page has been used */ }
  }

  // ---------- panel + HUD (shadow DOM, sits on top of the page; does not touch game elements) ----------
  const host = document.createElement('div');
  host.id = 'sw-coach-host';
  host.style.cssText = MOBILE ? 'position:fixed;top:8px;right:8px;z-index:2147483646;' : 'position:fixed;top:64px;right:12px;z-index:2147483646;';
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
  <style>
    :host{all:initial;
      --bg:#1c1c1e;--card:#2c2c2e;--raise:#3a3a3c;--sel:#636366;--fill:rgba(118,118,128,.24);--fill2:rgba(118,118,128,.14);
      --sep:rgba(84,84,88,.6);--l1:#f5f5f7;--l2:rgba(235,235,245,.64);--l3:rgba(235,235,245,.36);
      --green:#30d158;--orange:#ff9f0a;--red:#ff453a;--gold:#f5c542;--blue:#0a84ff;--purple:#bf5af2;
      --font:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI Variable Text","Segoe UI",system-ui,Roboto,sans-serif}
    .p{width:min(380px,calc(100vw - 16px));max-height:82vh;display:flex;flex-direction:column;background:var(--bg);color:var(--l1);border-radius:14px;
       font:13px/1.38 var(--font);letter-spacing:-.08px;-webkit-font-smoothing:antialiased;
       box-shadow:0 0 0 .5px rgba(255,255,255,.14),0 18px 48px rgba(0,0,0,.55);overflow:hidden;position:relative}
    .h{display:flex;align-items:center;gap:6px;padding:10px 12px 6px;cursor:move;user-select:none}
    .h b{color:var(--l1);font-size:13px;font-weight:600;flex:1}
    .h button{all:unset;cursor:pointer;color:var(--l2);width:24px;height:24px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:14px}
    .h button:hover{background:var(--fill);color:var(--l1)}
    .tabs{display:flex;margin:0 12px 8px;padding:2px;background:var(--fill);border-radius:9px;gap:0}
    .tabs button{all:unset;cursor:pointer;flex:1;text-align:center;padding:4px 0;color:var(--l1);font-weight:500;font-size:11px;border-radius:7px;white-space:nowrap}
    .tabs button:hover{background:var(--fill2)}
    .tabs button.on{background:var(--sel);font-weight:600;box-shadow:0 3px 8px rgba(0,0,0,.24),0 0 0 .5px rgba(0,0,0,.08)}
    .body{overflow:auto;padding:2px 12px 10px;flex:1 1 auto;min-height:0}
    .body::-webkit-scrollbar{width:8px}.body::-webkit-scrollbar-thumb{background:var(--fill);border-radius:4px}
    .grip{position:absolute;right:0;bottom:0;width:20px;height:20px;cursor:nwse-resize;z-index:3;display:flex;align-items:flex-end;justify-content:flex-end;
      color:var(--l3);font:600 12px/1 var(--font);padding:0 4px 3px 0;box-sizing:border-box}
    .grip:hover{color:var(--l1)}
    .hgrip{all:unset;cursor:nwse-resize;position:absolute;right:2px;bottom:1px;color:var(--l3);font:600 10px/1 var(--font);padding:1px 2px}
    .hgrip:hover{color:var(--l1)}
    .bar{height:4px;background:var(--fill);border-radius:2px;overflow:hidden;margin:4px 0}.bar i{display:block;height:100%;background:var(--green)}
    .x{all:unset;cursor:pointer;color:var(--l3);padding:0 4px}.x:hover{color:var(--red)}
    .row{display:flex;align-items:center;gap:6px}
    .row select,.row input{background:var(--fill);color:var(--l1);border:0;border-radius:6px;padding:3px 6px;font:12px var(--font)}
    .kpi{display:flex;gap:8px;margin-bottom:8px}
    .kpi div{flex:1;background:var(--card);border-radius:10px;padding:8px 10px}
    .kpi .v{font-size:17px;font-weight:600;color:var(--l1);font-variant-numeric:tabular-nums}
    .kpi .l{color:var(--l2);font-size:11px}
    .focus{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;align-items:center}
    .focus span{color:var(--l2);font-size:11px;margin-right:4px}
    .sk{all:unset;cursor:pointer;width:24px;height:24px;border-radius:6px;display:flex;align-items:center;justify-content:center;opacity:.5}
    .sk img{width:18px;height:18px;image-rendering:pixelated}
    .sk:hover{opacity:.85;background:var(--fill2)}
    .sk.on{opacity:1;background:var(--sel);box-shadow:inset 0 0 0 1px rgba(255,255,255,.55)}
    ol{margin:0;padding:0;list-style:none}
    .dothis{background:var(--card);border-radius:12px;padding:10px 12px;margin-bottom:8px;box-shadow:inset 0 0 0 1.5px var(--gold)}
    .dothis.quests{box-shadow:inset 0 0 0 1.5px var(--blue)}.dothis.quests .dh{color:var(--blue)}.dothis.quests ol{list-style:none;padding:0;margin:0}
    .dothis .dh{font-weight:700;color:var(--gold);margin-bottom:4px}
    .dothis li{padding:5px 0;border-top:.5px solid var(--sep);font-size:13px}.dothis li:first-child{border-top:0}
    .dothis .dn{display:inline-block;min-width:52px;color:var(--l2);font-weight:600}
    .dothis .dm{font-size:11px;color:var(--l3);margin-top:4px}

    /* ---- Plan: summary card ---- */
    .sum{background:var(--card);border-radius:12px;padding:12px 14px 0;margin-bottom:8px}
    .sum .cap{font-size:11px;color:var(--l2);font-weight:500}
    .sum .big{font-size:30px;line-height:34px;font-weight:600;letter-spacing:-.6px;font-variant-numeric:tabular-nums;margin:1px 0 10px}
    .sum .big small{font-size:15px;font-weight:500;color:var(--l2);letter-spacing:0;margin-left:3px}
    .sum .trio{display:grid;grid-template-columns:repeat(3,1fr);border-top:.5px solid var(--sep);margin:0 -14px;padding:0}
    .sum .trio div{padding:8px 14px 10px;min-width:0}
    .sum .trio div+div{border-left:.5px solid var(--sep)}
    .sum .trio span{display:block;font-size:11px;color:var(--l2);white-space:nowrap}
    .sum .trio b{display:block;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .sum .trio .bad b{color:var(--orange)}
    /* ---- Plan: controls ---- */
    .chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center}
    .chip{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:500;padding:4px 10px;border-radius:999px;background:var(--fill);color:var(--l1);cursor:pointer}
    .chip:hover{background:rgba(118,118,128,.34)}
    .chip[disabled]{cursor:default;background:none;color:var(--l2);padding:4px 4px}
    .chip i{position:relative;width:26px;height:16px;border-radius:8px;background:rgba(120,120,128,.4);flex:0 0 auto;transition:background .2s}
    .chip i::after{content:'';position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:6px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.3);transition:transform .2s}
    .chip.on i{background:var(--green)}.chip.on i::after{transform:translateX(10px)}
    .chip.off:not([disabled]) i{background:rgba(120,120,128,.4)}
    .fbar{display:flex;align-items:center;gap:8px;background:var(--card);border-radius:12px;padding:6px 10px;margin-bottom:10px}
    .fbar .fl{font-size:12px;color:var(--l1);font-weight:500;white-space:nowrap}
    .fbar .fl em{display:block;font-style:normal;color:var(--l2);font-size:11px;font-weight:400}
    .fbar .fic{display:flex;flex-wrap:wrap;gap:2px}
    .fbar .sk{width:21px;height:21px;border-radius:5px}.fbar .sk img{width:15px;height:15px}
    /* ---- Plan: status + steps ---- */
    .status{padding:7px 10px;border-radius:10px;margin-bottom:8px;font-weight:500;background:var(--card)}
    .status.sl{display:flex;align-items:center;gap:8px;font-size:12px;padding:0 4px;background:none;margin:2px 0 6px}
    .status.sl::before{content:'';width:8px;height:8px;border-radius:4px;flex:0 0 auto}
    .status.good{color:var(--l1)}.status.good::before{background:var(--green)}
    .status.todo{color:var(--l1)}.status.todo::before{background:var(--orange)}
    .status.good:not(.sl){background:rgba(48,209,88,.16);color:var(--green)}.status.todo:not(.sl){background:rgba(255,159,10,.16);color:var(--orange)}
    ol.cp{background:var(--card);border-radius:12px;overflow:hidden}
    ol.cp li.st{background:none;border:0;border-radius:0;margin:0;padding:9px 10px 10px 12px;position:relative}
    ol.cp li.st+li.st::before{content:'';position:absolute;top:0;left:42px;right:0;border-top:.5px solid var(--sep)}
    .st .r1{display:flex;align-items:center;gap:6px;font-size:13px;line-height:20px;margin-bottom:6px}
    .st .r1 b{flex:0 0 22px;height:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#1c1c1e;background:var(--orange);font-variant-numeric:tabular-nums;margin-right:2px}
    .st.ok .r1 b{background:var(--green)}
    .st .r1 .a{color:var(--l1);font-weight:500;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .st .r1 .a.ok{color:var(--l2);font-weight:400}
    .st .r1 .w{color:var(--l2);font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
    .ocs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;margin-left:30px;padding:2px;background:var(--fill2);border-radius:9px}
    .oc{all:unset;cursor:pointer;box-sizing:border-box;min-width:0;border-radius:7px;padding:4px 6px 4px;display:flex;flex-direction:column;gap:1px;color:var(--l2);position:relative}
    .oc:hover{background:var(--fill2);color:var(--l1)}
    .oc.on{background:var(--sel);color:var(--l1);box-shadow:0 2px 6px rgba(0,0,0,.25)}
    .oc.lk{box-shadow:inset 0 0 0 1.5px var(--gold)}
    .oc.qs{box-shadow:inset 0 0 0 1.5px var(--blue)}
    .oc.lk.qs{box-shadow:inset 0 0 0 1.5px var(--gold),inset 0 0 0 3px var(--blue)}
    .oc.on.lk{box-shadow:inset 0 0 0 1.5px var(--gold),0 2px 6px rgba(0,0,0,.25)}
    .oc.on.qs{box-shadow:inset 0 0 0 1.5px var(--blue),0 2px 6px rgba(0,0,0,.25)}
    .oc.lo .on1 em{text-decoration:line-through;text-decoration-color:var(--red)}
    .oc.lo{opacity:.6}
    .oc .on1{display:flex;align-items:center;gap:4px;font-size:12px;line-height:16px;white-space:nowrap;overflow:hidden}
    .oc .on1 img{width:14px;height:14px;flex:0 0 auto;image-rendering:pixelated}
    .oc .on1 em{font-style:normal;overflow:hidden;text-overflow:ellipsis;min-width:0}
    .oc .on1 i{font-style:normal;font-size:10px;font-weight:600;color:var(--l2);flex:0 0 auto}
    .oc .on2{display:flex;justify-content:space-between;gap:4px;overflow:hidden;font-size:10.5px;line-height:14px;color:var(--l2);font-variant-numeric:tabular-nums;white-space:nowrap}
    .oc.on .on2 span:last-child{color:var(--l1);font-weight:600}
    .oc .on2 .dl{color:#ff8a80}.oc .on2 .dl.up{color:var(--green)}.oc .on2 .dl.eq{color:var(--l2)}
    .oc .nb{opacity:.6}
    .oc .pin{position:absolute;top:3px;right:4px;width:6px;height:6px;border-radius:3px;background:#fff}
    .st .qln{font-size:11.5px;font-weight:500;color:#64aaff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:6px 0 0 30px}
    .st .qln.fin::before{content:'✓ '}
    .st .qln.off{color:var(--l2);font-weight:400}
    .st .wn{font-size:11px;color:var(--orange);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:5px 0 0 30px}
    .key{display:flex;gap:12px;font-size:11px;color:var(--l2);margin:7px 4px 0}
    .key span{display:inline-flex;align-items:center;gap:5px}
    .key i{width:10px;height:10px;border-radius:3px;box-sizing:border-box}
    details.more{margin-top:10px;background:var(--card);border-radius:12px;padding:0 12px}
    details.more summary{cursor:pointer;color:var(--l1);font-size:13px;padding:9px 0;list-style:none;display:flex;justify-content:space-between}
    details.more summary::-webkit-details-marker{display:none}
    details.more summary::after{content:'›';color:var(--l3);font-size:16px;line-height:16px;transition:transform .2s}
    details.more[open] summary::after{transform:rotate(90deg)}
    details.more[open]{padding-bottom:10px}
    /* ---- shared list / text styles (other tabs) ---- */
    li{padding:8px 10px;margin-bottom:6px;background:var(--card);border-radius:10px;border-left:3px solid var(--fill)}
    li.do{border-left-color:var(--orange)}
    li.ok{border-left-color:var(--green)}
    .t{font-weight:600;display:flex;align-items:center;gap:6px}
    .t img{width:16px;height:16px;image-rendering:pixelated}
    .m{color:var(--l2);font-size:11.5px}
    .m img{width:16px;height:16px;vertical-align:-3px;image-rendering:pixelated;margin-right:2px}
    .tag{display:inline-block;font-size:10px;font-weight:600;padding:1px 6px;border-radius:5px;vertical-align:1px;white-space:nowrap;background:var(--fill);color:var(--l1)}
    .lucky{background:rgba(245,197,66,.2);color:var(--gold)}.quest{background:rgba(10,132,255,.22);color:#64aaff}.fz{background:var(--fill);color:var(--l1)}.qdead{background:var(--fill2);color:var(--l3);text-decoration:line-through}
    .warn{color:var(--orange)}.col{color:var(--purple)}
    .act{color:var(--orange);font-size:11.5px;margin-top:2px}
    .act.ok{color:var(--green)}
    .alt{margin-top:8px;color:var(--l2);font-size:11px;padding:0 4px}
    .msg{color:var(--l2);padding:12px 4px}
    .sec{margin:14px 4px 6px;color:var(--l2);font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.4px}
    .rr{background:rgba(255,159,10,.1);border-radius:10px;padding:8px 10px;margin-bottom:6px}
    table{width:100%;border-collapse:collapse}
    td,th{padding:5px 3px;text-align:right;font-size:11.5px;font-variant-numeric:tabular-nums}
    td{border-bottom:.5px solid var(--sep)}
    th{color:var(--l2);font-weight:500;border-bottom:.5px solid var(--sep)}
    td:first-child,th:first-child{text-align:left}
    td img{width:16px;height:16px;vertical-align:-3px;margin-right:4px;image-rendering:pixelated}
    tr.fz td{color:var(--gold)}
    .btn{all:unset;cursor:pointer;background:var(--fill);border-radius:6px;padding:3px 9px;color:var(--l1);font-size:11.5px;font-weight:500}
    .btn:hover{background:rgba(118,118,128,.36)}
    .btn.mini{padding:1px 7px;font-size:11px}
    .logc{background:var(--card);border-radius:10px;padding:8px 10px;margin-bottom:6px}
    .set{display:grid;grid-template-columns:1fr 90px;gap:7px 8px;align-items:center;padding:10px 4px;border-top:.5px solid var(--sep);margin-top:10px;font-size:12px}
    .set input[type=text]{grid-column:1/-1;width:100%;box-sizing:border-box;background:var(--fill);color:var(--l1);border:0;border-radius:6px;padding:4px 6px;font:12px var(--font)}
    .set input[type=number],.set select{width:80px;background:var(--fill);color:var(--l1);border:0;border-radius:6px;padding:3px 6px;font:12px var(--font)}
    .ovr{display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--card);border-radius:10px;padding:8px 12px;margin-bottom:4px;cursor:pointer}
    .ovr input{accent-color:var(--green);width:16px;height:16px;flex:0 0 auto;order:2}
    .ovr span{display:flex;flex-direction:column;min-width:0}
    .ovr b{font-size:13px;font-weight:500;color:var(--l1)}.ovr small{font-size:11px;color:var(--l2)}
    .strip{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;font-size:11.5px;color:var(--l2);margin:0 0 6px}
    .flash{position:absolute;left:12px;right:12px;bottom:12px;background:rgba(58,58,60,.96);color:var(--l1);border-radius:10px;padding:8px 12px;display:none;box-shadow:0 6px 20px rgba(0,0,0,.4);font-size:12px}
    .foot{color:var(--l3);font-size:10.5px;padding:6px 14px 10px}
    .dot{display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:5px}

    /* ---- drawn over the game's queue ---- */
    .bd{position:fixed;min-width:20px;height:20px;padding:0 5px;box-sizing:border-box;border-radius:10px;font:700 12px/20px var(--font);
        text-align:center;background:#f2c75c;color:#1a1300;box-shadow:0 0 0 2px #141a2b,0 2px 6px rgba(0,0,0,.6);white-space:nowrap;pointer-events:none}
    .bd.ok{background:#4fbf7a;color:#08200f}
    .bd.park{background:#0a84ff;color:#fff}.bd.wait{background:#48484a;color:#d1d1d6}.bd.upq{box-shadow:0 0 0 2px #0a84ff,0 4px 12px rgba(0,0,0,.45)}
    .bd.big{min-width:28px;height:28px;border-radius:14px;font:800 16px/28px var(--font);padding:0 7px;transform:translate(-100%,-50%);z-index:2147483646}
    .bd.big small{font-size:11px;font-weight:700;margin-left:4px}
    .bd small{font-weight:600;font-size:10px;margin-left:3px}
    .bk{position:fixed;transform:translate(-100%,-100%);padding:0 2px;border-radius:4px;font:700 10px/13px var(--font);background:rgba(10,14,26,.82);white-space:nowrap;z-index:2147483646}
    .bk.g{color:#7fe0a0}.bk.y{color:#ffd866}.bk.r{color:#ff9a7a}.bk.nb{color:#9aa3bf;opacity:.75}
    .bk.pk{box-shadow:0 0 0 1px #f2c75c}
    .sc{position:fixed;transform:translate(-100%,-50%);padding:1px 6px;border-radius:6px;font:600 11px/15px var(--font);color:var(--l1);background:rgba(14,19,34,.88);border:1px solid #3a4670;white-space:nowrap;z-index:2147483645}
    .sc b{color:#f2c75c}.sc .a{color:#ffd866}.sc.ok{border-color:#2f6b45}.sc.ok .a{color:#7fe0a0}
    .sc.sm{transform:translate(-100%,-100%);border-color:#c9a34a}
    .sc.sm.in{transform:translate(0,-100%)}
    /* quick-pick boxes: one per option, left of the step circle; click = make it the plan's pick */
    .qrow{position:fixed;transform:translate(-100%,-50%);display:flex;align-items:center;gap:6px;z-index:2147483646;pointer-events:none}
    .qrow .bd.big{position:static;transform:none}
    .why{pointer-events:auto;cursor:help;white-space:nowrap;padding:2px 6px;border-radius:9px;background:rgba(28,28,30,.88);color:#f2c75c;border:1px solid #c9a34a;font:700 10px/1.2 var(--font);flex:0 0 auto}.why.tie{color:#9aa3bf;border-color:#48484a}
    .shk{position:fixed;box-sizing:border-box;border-radius:10px;pointer-events:none;z-index:2147483646}
    .shk.on{box-shadow:0 0 0 3px #30d158,0 0 18px rgba(48,209,88,.45)}
    .shk span{position:absolute;right:56px;top:-11px;padding:2px 9px;border-radius:999px;font:700 12px/18px var(--font);white-space:nowrap;background:#2c2c2e;color:#ffb3a8;box-shadow:0 2px 8px rgba(0,0,0,.5)}
    .shk.on span{background:#30d158;color:#04210f}
    .qrow.in{transform:translate(0,-50%)}
    .qrow.in .bd.big{opacity:.92}
    .tip{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--sep)}.sec+.tip{border-top:0}.tip>img{width:26px;height:26px;flex:0 0 auto;image-rendering:pixelated}.tip>div{min-width:0;flex:1}
    .cin{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:7px 9px;border-radius:8px;border:1px solid var(--sep);background:var(--fill);color:var(--l1);font:13px var(--font)}.cprow{display:flex;gap:6px;align-items:stretch;margin-top:6px}.cprow .cin{flex:1;min-width:0;margin-top:0}.cin{user-select:text;-webkit-user-select:text}#clTok{-webkit-text-security:disc}.lnk{color:#5eb0ff}
    .ql{all:unset;box-sizing:border-box;pointer-events:auto;cursor:pointer;max-width:150px;display:flex;align-items:center;gap:6px;padding:4px 9px;border-radius:9px;font:600 11.5px/15px var(--font);white-space:nowrap;
        color:#9ecbff;background:rgba(28,28,30,.9);box-shadow:inset 0 0 0 1.5px rgba(10,132,255,.75),0 4px 12px rgba(0,0,0,.45)}
    .ql span{overflow:hidden;text-overflow:ellipsis;min-width:0}
    .ql b{font-weight:700;color:#fff;flex:0 0 auto;font-variant-numeric:tabular-nums}
    .ql.on{background:#0a84ff;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,.45)}
    .ql.on.fin{box-shadow:0 0 0 2px #fff,0 0 12px rgba(10,132,255,.8)}
    .ql.off{opacity:.8}
    .ql.off b{color:#9ecbff}
    .cn{position:absolute;top:-4px;left:-4px;pointer-events:none;box-sizing:border-box}
    .cn.mat{width:14px;height:14px;border-radius:7px;background:var(--red);color:#fff;font:800 10px/14px var(--font);text-align:center;box-shadow:0 0 0 2px #1c1c1e}
    .cn.drop{width:9px;height:9px;border-radius:5px;background:var(--purple);box-shadow:0 0 0 2px #1c1c1e;top:-2px;left:-2px}
    .oc .cn{position:static;flex:0 0 auto;box-shadow:none;pointer-events:auto}
    .oc .cn.mat{width:12px;height:12px;font-size:9px;line-height:12px}
    .oc .cn.drop{width:7px;height:7px}
    .rrh{pointer-events:auto;cursor:help;display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:12px;background:var(--orange);color:#1c1c1e;font:800 15px/1 var(--font);box-shadow:0 4px 12px rgba(0,0,0,.45);flex:0 0 auto}
    .tag.rrt{background:rgba(255,159,10,.2);color:var(--orange)}
    .tag.pair{background:rgba(48,209,88,.2);color:var(--green)}
    .qb.pr::after{content:'';position:absolute;left:2px;bottom:2px;width:7px;height:7px;border-radius:4px;background:var(--green);box-shadow:0 0 0 1.5px #1c1c1e;pointer-events:none}
    .rrh.s1{background:#e8501a;color:#fff;box-shadow:0 0 0 2px rgba(255,255,255,.85),0 4px 12px rgba(0,0,0,.5)}.rrh.s2{background:#ff9f0a;color:#1c1c1e}.rrh.s3{background:#ffe1b8;color:#6b4312}
    .tag.rrt.s1{background:#e8501a;color:#fff}.tag.rrt.s2{background:rgba(255,159,10,.35);color:#ffcf7a}.tag.rrt.s3{background:rgba(255,225,184,.18);color:#ffe1b8}
    .rr.s1{background:rgba(232,80,26,.22);box-shadow:inset 3px 0 0 #e8501a}.rr.s2{box-shadow:inset 3px 0 0 #ff9f0a}.rr.s3{background:rgba(255,225,184,.07);box-shadow:inset 3px 0 0 #ffe1b8}
    .key{flex-wrap:wrap;row-gap:4px}
    .key b{display:inline-flex}
    .key .cn,.key .rrh{box-shadow:none}
    .pks{pointer-events:auto;cursor:help;display:flex;align-items:center;justify-content:center;min-width:24px;height:22px;padding:0 4px;border-radius:11px;background:rgba(28,28,30,.85);color:#8fc4ff;border:1.5px dashed #0a84ff;font:700 11px/1 var(--font);flex:0 0 auto}
    .seg{display:flex;padding:2px;background:var(--fill);border-radius:8px;margin:0 0 10px}
    .seg button{all:unset;cursor:pointer;flex:1;text-align:center;padding:3px 0;font-size:12px;font-weight:500;color:var(--l1);border-radius:6px}
    .seg button.on{background:var(--sel);font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,.24)}
    :host(.appopen) #ov,:host(.appopen) #ov *,:host(.appopen) #hud,:host(.appopen) #hud *,:host(.appall) *{visibility:hidden !important;pointer-events:none !important}
    .tth{opacity:0 !important;pointer-events:none !important;transition:opacity .08s}
    .qp{display:flex;gap:4px;padding:3px;border-radius:10px;background:rgba(28,28,30,.9);box-shadow:0 0 0 .5px rgba(255,255,255,.16),0 4px 12px rgba(0,0,0,.5);pointer-events:auto}
    .qb{all:unset;box-sizing:border-box;position:relative;width:var(--qs,28px);height:var(--qs,28px);border-radius:7px;background:#2c2c2e;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:.55;touch-action:manipulation}
    .qb img{width:68%;height:68%;image-rendering:pixelated;pointer-events:none}
    .qb:hover{opacity:1;background:#3a3a3c}
    .qb.pk{opacity:1;background:#636366;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.85)}
    .qb.lk{opacity:1;box-shadow:inset 0 0 0 2px var(--gold),0 0 8px rgba(245,197,66,.55)}
    .qb.qs{opacity:1;box-shadow:inset 0 0 0 2px var(--blue),0 0 8px rgba(10,132,255,.5)}
    .qb.lk.qs{box-shadow:inset 0 0 0 2px var(--gold),0 0 0 2px var(--blue)}
    .qb.pk.lk{box-shadow:inset 0 0 0 2px var(--gold),inset 0 0 0 3.5px rgba(255,255,255,.85),0 0 8px rgba(245,197,66,.55)}
    .qb.pk.qs{box-shadow:inset 0 0 0 2px var(--blue),inset 0 0 0 3.5px rgba(255,255,255,.85),0 0 8px rgba(10,132,255,.5)}
    .qb.lo img{filter:grayscale(1);opacity:.6}
    .qb .tr{position:absolute;right:2px;bottom:0;font:700 9px/11px var(--font);color:#fff;text-shadow:0 0 2px #000,0 0 2px #000;pointer-events:none}
    .qb .pin{position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:4px;background:#fff;box-shadow:0 0 0 2px #1c1c1e;pointer-events:none}
    #hud{position:fixed;display:none;padding-right:14px !important;align-items:center;gap:8px;padding:6px 10px;background:rgba(20,26,43,.92);border:1px solid #c9a34a;border-radius:8px;
         color:var(--l1);font:12px/1.3 var(--font);box-shadow:0 4px 14px rgba(0,0,0,.5);cursor:move;user-select:none;min-width:190px}
    #hud img{width:26px;height:26px;image-rendering:pixelated}
    #hud .hn{font-weight:700;color:#f2c75c;white-space:nowrap;max-width:230px;overflow:hidden;text-overflow:ellipsis}
    #hud .hb{height:5px;background:#2c3658;border-radius:3px;margin:3px 0;overflow:hidden}
    #hud .hb i{display:block;height:100%;background:#f2c75c}
    #hud .ht{font-size:11px;color:#c9d1e8;white-space:nowrap}
    #hud.walk .hb i{background:#8fd0ff}
</style>
  <div class="p" id="panel">
    <div class="h"><b>Coach</b><button id="gear" title="Settings">⚙</button><button id="min" title="Collapse">–</button></div>
    <div class="tabs" id="tabs"><button data-t="plan">Plan</button><button data-t="tips">Tips</button><button data-t="goals">Goals</button><button data-t="xp">XP</button><button data-t="mobs">Mobs</button><button data-t="drops">Drops</button><button data-t="bank">Bank</button><button data-t="ov">Overlay</button><button data-t="log">Stats</button></div>
    <div class="body" id="body"><div class="msg">Waiting for your task queue…</div></div>
    <div class="foot">Read-only — never clicks or types in the game · drag ⇲ to resize</div>
    <div class="flash" id="flash"></div>
    <div class="grip" id="grip" title="Drag to resize the panel · double-click to reset">⇲</div>
  </div>
  <div id="hud"></div>
  <div id="ov" style="position:fixed;left:0;top:0;width:0;height:0;pointer-events:none"></div>`;
  const $ = id => shadow.getElementById(id);
  // While you're typing in one of the Coach's boxes, keep the keys inside the Coach so the game's number
  // hotkeys don't fire. Keys pass through to the game normally the rest of the time.
  const typingInCoach = () => { const a = shadow.activeElement; return !!a && /INPUT|SELECT|TEXTAREA/.test(a.tagName); };
  ['keydown', 'keyup', 'keypress'].forEach(type => {
    host.addEventListener(type, e => { if (typingInCoach()) e.stopPropagation(); });
  });
  // if a skill icon can't load, show its first two letters instead
  shadow.addEventListener('error', e => {
    const im = e.target;
    if (im && im.tagName === 'IMG' && !im.dataset.fb) { im.dataset.fb = 1; const sp = document.createElement('span'); sp.textContent = (im.alt || '?').toUpperCase(); sp.style.cssText = 'font:700 9px system-ui;color:#c9b98a;min-width:16px;text-align:center;display:inline-block'; sp.title = im.title; im.replaceWith(sp); }
  }, true);
  function flash(s) { const f = $('flash'); f.textContent = s; f.style.display = 'block'; clearTimeout(flash._t); flash._t = setTimeout(() => { f.style.display = 'none'; }, 6000); }

  function makeDraggable(handle, onMove, onDone) { // only moves our own elements
    let sx, sy, ox, oy, on = false;
    handle.addEventListener('pointerdown', e => { if (e.target.tagName === 'BUTTON') return; on = true; sx = e.clientX; sy = e.clientY; const r = onMove(null); ox = r.left; oy = r.top; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener('pointermove', e => { if (on) onMove({ left: ox + e.clientX - sx, top: oy + e.clientY - sy }); });
    handle.addEventListener('pointerup', () => { if (on) { on = false; onDone(); } });
  }
  makeDraggable(shadow.querySelector('.h'), p => {
    if (!p) return host.getBoundingClientRect();
    host.style.left = p.left + 'px'; host.style.top = p.top + 'px'; host.style.right = 'auto';
  }, () => { cfg.pos = { left: host.style.left, top: host.style.top }; store.save(); });
  makeDraggable($('hud'), p => {
    const h = $('hud');
    if (!p) return h.getBoundingClientRect();
    h.style.left = p.left + 'px'; h.style.top = p.top + 'px'; h.style.transformOrigin = 'top left'; h.style.transform = (cfg.hudScale || 1) !== 1 ? `scale(${cfg.hudScale})` : 'none';
    cfg.hudPos = { left: p.left, top: p.top };
  }, () => store.save());
  (function () { // drag the timer's ⇲ corner to make it bigger or smaller
    const h = $('hud'); let rs = null;
    h.addEventListener('pointerdown', e => { if (!e.target.closest('.hgrip')) return; rs = { x: e.clientX, y: e.clientY, s: cfg.hudScale || 1 }; h.setPointerCapture(e.pointerId); e.preventDefault(); });
    h.addEventListener('pointermove', e => { if (!rs) return; cfg.hudScale = Math.round(Math.min(2.5, Math.max(0.6, rs.s * (1 + ((e.clientX - rs.x) + (e.clientY - rs.y)) / 250))) * 100) / 100; drawHud(); });
    h.addEventListener('pointerup', () => { if (rs) { rs = null; store.save(); } });
    h.addEventListener('dblclick', e => { if (e.target.closest('.hgrip')) { cfg.hudScale = 1; store.save(); drawHud(); } });
  })();

  // drag the bottom-right corner to resize the panel (remembered); double-click it to go back to the normal size
  (function () {
    const g = $('grip'), pn = $('panel');
    let on = false, sx, sy, w0, h0;
    g.addEventListener('pointerdown', e => { on = true; sx = e.clientX; sy = e.clientY; const r = pn.getBoundingClientRect(); w0 = r.width; h0 = r.height; g.setPointerCapture(e.pointerId); e.preventDefault(); });
    g.addEventListener('pointermove', e => {
      if (!on) return;
      cfg.size = { w: Math.round(Math.min(Math.max(300, w0 + e.clientX - sx), window.innerWidth - 20)), h: Math.round(Math.min(Math.max(180, h0 + e.clientY - sy), window.innerHeight - 20)) };
      applySize();
    });
    g.addEventListener('pointerup', () => { if (on) { on = false; store.save(); } });
    g.addEventListener('dblclick', () => { cfg.size = null; store.save(); applySize(); });
  })();
  function applySize() {
    const pn = $('panel');
    pn.style.width = cfg.size ? cfg.size.w + 'px' : '';
    pn.style.height = cfg.size && !cfg.collapsed ? cfg.size.h + 'px' : '';
    pn.style.maxHeight = cfg.size ? 'none' : '';
    $('body').style.zoom = cfg.textScale && cfg.textScale !== 100 ? cfg.textScale / 100 : '';
    $('grip').style.display = cfg.collapsed ? 'none' : '';
  }
  $('min').addEventListener('click', () => { cfg.collapsed = !cfg.collapsed; store.save(); render(); });
  $('gear').addEventListener('click', () => { cfg.showSettings = !cfg.showSettings; store.save(); render(); });
  $('body').addEventListener('change', e => { const n = e.target.dataset && e.target.dataset.trialkc; if (!n) return; cfg.trialKc = { ...(cfg.trialKc || {}), [n]: Math.max(0, Math.round(Number(e.target.value) || 0)) }; store.save(); render(true); });
  $('body').addEventListener('input', e => { const cf = { clRepo: 'repo', clTok: 'token', clName: 'name' }[e.target.id]; if (cf) { cst.form[cf] = e.target.value; return; } if (e.target.id === 'bankQ') { cfg.bankQ = e.target.value; clearTimeout(window.__swq); window.__swq = setTimeout(() => { store.save(); const el = shadow.activeElement; render(true); const n = $('bankQ'); if (n && el && el.id === 'bankQ') { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); } });
  $('tabs').addEventListener('click', e => { const t = e.target.closest('button'); if (t) { cfg.tab = t.dataset.t; store.save(); render(true); } });
  $('body').addEventListener('click', e => {
    const bke = e.target.closest('[data-bankend]');
    if (bke) { cfg.bankEnd = bke.dataset.bankend; store.save(); lastQueueSig = ''; try { tick(); } catch (er) { /* ignore */ } render(true); return; }
    const ovk = e.target.closest('[data-ovk]');
    if (ovk) { cfg[ovk.dataset.ovk] = ovk.checked; store.save(); lastQueueSig = ''; if (ovk.dataset.ovk === 'unlockNudge') tick.nuT = 0; try { tick(); drawBadges(); drawHud(); } catch (er) { /* ignore */ } return; }
    const pu = e.target.closest('[data-pairuse]');
    if (pu) { cfg.slayPair = pu.dataset.pairuse.split('|'); store.save(); lastQueueSig = ''; flash('Slay pair set: ' + cfg.slayPair.map(cap).join(' + ')); try { tick(); } catch (er) { /* ignore */ } render(true); return; }
    if (e.target.closest('#pairSave')) { cfg.slayPair = [$('pairA').value, $('pairB').value].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i); cfg.pairBoost = Math.max(0, Math.min(200, Number($('pairPct').value) || 0)); store.save(); lastQueueSig = ''; flash(cfg.slayPair.length ? 'Slay pair saved' : 'Slay pair cleared'); try { tick(); } catch (er) { /* ignore */ } render(true); return; }
    if (e.target.closest('#pairClear')) { cfg.slayPair = []; store.save(); lastQueueSig = ''; try { tick(); } catch (er) { /* ignore */ } render(true); return; }
    const stb = e.target.closest('[data-stab]');
    if (stb) { cfg.statsTab = stb.dataset.stab; store.save(); render(true); return; }
    if (e.target.closest('#resetTrack')) { if (confirmClear) { track = { tasks: [], walks: [] }; store.saveTrack(); computeCalib(); lastQueueSig = ''; confirmClear = false; tick(); } else { confirmClear = true; flash('Press "Reset measurements" again to clear them.'); setTimeout(() => { confirmClear = false; }, 5000); } return; }
    if (e.target.closest('#resetOffers')) { if (confirmClear) { offers = { list: [], seen: [] }; store.saveOffers(); confirmClear = false; render(true); } else { confirmClear = true; flash('Press "Reset offer log" again to clear it.'); setTimeout(() => { confirmClear = false; }, 5000); } return; }
    const ovs = e.target.closest('[data-ovs]');
    if (ovs) { cfg.sidecarShift = Math.max(0, Math.min(400, (cfg.sidecarShift || 0) + Number(ovs.dataset.ovs))); store.save(); render(); return; }
    const inv = e.target.closest('[data-inv]');
    if (inv) { cfg.invSlots = Math.max(1, Math.min(60, (cfg.invSlots || 36) + Number(inv.dataset.inv))); store.save(); lastQueueSig = ''; tick(); render(); return; }
    const lkB = e.target.closest('[data-lock]');
    if (lkB) { cfg.locks = cfg.locks || {}; cfg.locks[lkB.dataset.lock] = lkB.dataset.opt; store.save(); lastQueueSig = ''; tick(); render(); return; }
    const ulB = e.target.closest('[data-unlock]');
    if (ulB) { if (cfg.locks) delete cfg.locks[ulB.dataset.unlock]; store.save(); lastQueueSig = ''; tick(); render(); return; }
    const qfB = e.target.closest('[data-qfocus]');
    if (qfB) { const kq = qfB.dataset.qfocus; if (cfg.questFocus === kq) { cfg.questFocus = null; cfg.questFocusName = null; } else { cfg.questFocus = kq; cfg.questFocusName = qfB.dataset.qname; } store.save(); lastQueueSig = ''; tick(); render(true); flash(cfg.questFocus ? `Quest focus: ${cfg.questFocusName} — its tasks count +${cfg.questFocusBoost ?? 30}% and stack at one spot.` : 'Quest focus off.'); return; }
    const sk = e.target.closest('[data-focus]');
    if (sk) { const s = sk.dataset.focus; cfg.focusSet = isFocus(s) ? cfg.focusSet.filter(x => x !== s) : [...(cfg.focusSet || []), s]; store.save(); lastQueueSig = ''; tick(); return; }
    const rf = e.target.closest('[data-roadfocus]');
    if (rf) { cfg.focusSet = [...new Set([...(cfg.focusSet || []), ...rf.dataset.roadfocus.split(',')])]; store.save(); lastQueueSig = ''; tick(); render(true); return; }
    const gf = e.target.closest('[data-gfocus]');
    if (gf) { const s = gf.dataset.gfocus; if (!isFocus(s)) cfg.focusSet = [...(cfg.focusSet || []), s]; store.save(); lastQueueSig = ''; tick(); return; }
    const gd = e.target.closest('[data-gdel]');
    if (gd) { cfg.goals.splice(Number(gd.dataset.gdel), 1); store.save(); render(true); return; }
    if (e.target.closest('#gAdd')) {
      const s2 = $('gS').value, L = Math.round(Number($('gL').value) || Number($('gL').placeholder));
      const v = lastSkills && lastSkills[s2];
      if (!(L >= 2 && L <= 120)) { flash('Pick a level between 2 and 120.'); return; }
      if (v && v.lvl >= L) { flash(`You're already ${cap(s2)} ${v.lvl}.`); return; }
      cfg.goals = cfg.goals.filter(g => g.s !== s2).concat([{ s: s2, lvl: L, x0: v && v.xp !== null ? v.xp : undefined, t: Date.now() }]);
      store.save(); render(true); return;
    }
    const qd = e.target.closest('[data-qdone]');
    if (qd) { questsDone[qd.dataset.qdone] = Date.now(); store.saveQuests(); render(true); return; }
    if (e.target.closest('#qAll')) { cfg.qAll = !cfg.qAll; store.save(); render(true); return; }
    if (e.target.closest('#qUndo')) { const last = Object.entries(questsDone).filter(([, v]) => v > 2).sort((a, b) => b[1] - a[1])[0]; if (last) { delete questsDone[last[0]]; store.saveQuests(); render(true); } else flash('Nothing to undo — the rest were worked out from the quest you\'re on.'); return; }
    if (e.target.closest('#pgInfo')) {
      const t = pageInfo(); const ta = $('pgText'); ta.style.display = 'block'; ta.value = t;
      try { navigator.clipboard.writeText(t).then(() => flash('Page info copied — paste it to Claude.'), () => { ta.select(); flash('Select-all and copy the box below.'); }); } catch (er) { ta.select(); }
      return;
    }
    if (e.target.closest('#awayOk')) { if (sess.away) sess.away.open = false; store.saveSession(); render(true); return; }
    if (e.target.closest('#resetSess')) { archiveSession(); sess = newSession(); store.saveSession(); render(); }
    if (e.target.closest('#resetMobs')) { mobStats = {}; store.saveSession(); lastQueueSig = ''; tick(); }
    if (e.target.closest('#clearLog')) { log = []; store.saveLog(); render(); }
    if (e.target.closest('#bkDown')) {
      const data = { app: 'scapewatch-coach', saved: new Date().toISOString(), swDev: devId, swOwn: ownCounts(), swPeers: peers, swDash: dash, swCoach: cfg, swSession: sess, swMobs: mobStats, swLog: log, swCol: col, swColCounts: colCounts, swColRolls: colRolls, swQuests: questsDone, swFood: food, swColSrc: colSrc, swBank: bank, swTrack: track, swOffers: offers, swColOff: colOff, swOwned: owned, swTips: tipLog };
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
      a.download = 'scapewatch-coach-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      shadow.appendChild(a); a.click(); a.remove();
      return;
    }
    if (e.target.closest('#bkMerge')) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        f.text().then(t => {
          try {
            const d = JSON.parse(t); if (d.app !== 'scapewatch-coach') throw new Error('not a Coach backup');
            const r = mergeBackup(d);
            lastQueueSig = ''; flash(r.length ? 'Merged: ' + r.join(', ') + '.' : 'Merged — nothing new in that backup.'); tick(); render(true);
          } catch (er) { flash("Couldn't merge that file: " + er.message); }
        });
      };
      inp.click();
      return;
    }
    if (e.target.closest('#goSync')) { cfg.tab = 'log'; cfg.statsTab = 'sync'; store.save(); render(true); return; }
    const pb = e.target.closest('[data-paste]'); if (pb) { pasteInto(pb.dataset.paste); return; }
    if (e.target.closest('#clGo')) { cloudConnect(); return; }
    if (e.target.closest('#upNow')) { askUpdates(true); return; }
    if (e.target.closest('#clNow')) { cst.next = 0; cloudSync(true); return; }
    if (e.target.closest('#clOff')) { cloud = { repo: '', token: '', name: cloud.name, joined: false, seen: {}, sig: '', devs: {}, lastPull: 0, lastPush: 0 }; cst.err = ''; cst.ok = null; saveCloud(); flash('Disconnected. What this device already learned stays here.'); render(true); return; }
    if (e.target.closest('#syncNow')) { pullSync(); pushSync(); flash('Syncing…'); setTimeout(() => render(true), 1500); return; }
    if (e.target.closest('#syncTog')) { cfg.syncOn = cfg.syncOn === false; set({ swCoach: cfg }); if (cfg.syncOn) { pullSync(); queueSync(); } render(true); return; }
    if (e.target.closest('#bkUp')) {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
      inp.onchange = () => {
        const f = inp.files && inp.files[0]; if (!f) return;
        f.text().then(t => {
          try {
            const d = JSON.parse(t); if (d.app !== 'scapewatch-coach') throw new Error('not a Coach backup');
            cfg = { ...DEFAULTS, ...d.swCoach }; mobStats = d.swMobs || {}; log = d.swLog || []; col = d.swCol || {}; colCounts = d.swColCounts || {}; colRolls = d.swColRolls || {}; questsDone = d.swQuests || {}; food = d.swFood || { all: {}, byMob: {} }; colSrc = d.swColSrc || {}; bank = d.swBank || bank; track = d.swTrack || track; offers = d.swOffers || offers; peers = d.swPeers || {}; if (d.swDev && d.swDev !== devId && d.swOwn) peers[d.swDev] = d.swOwn; delete peers[devId]; colOff = d.swColOff || {}; owned = d.swOwned || owned; tipLog = d.swTips || [];
            if (d.swDev && d.swDev !== devId) { const tg = l => (l || []).map(x => (x._d ? x : { ...x, _d: d.swDev })); log = tg(log); track.tasks = tg(track.tasks); track.walks = tg(track.walks); offers.list = tg(offers.list); tipLog = tg(tipLog); }   // still that device's results, so they aren't shared twice
            cloud.seen = {}; saveCloud(); set({ swPeers: peers, swOwned: owned, swTips: tipLog }); computeCalib();
            if (d.swSession && d.swSession.started) sess = { ...newSession(), ...d.swSession, lastT: Date.now(), prev: {} };
            store.save(); store.saveSession(); store.saveLog(); store.saveCol(); store.saveBank(); store.saveQuests(); store.saveFood(); store.saveTrack(); store.saveOffers();
            lastQueueSig = ''; flash('Backup restored.'); tick();
          } catch (er) { flash("Couldn't read that file: " + er.message); }
        });
      };
      inp.click();
      return;
    }
    const ct = e.target.closest('[data-colkey]');
    if (ct) {
      const kk = ct.dataset.colkey, mk = kk.split('|')[0], mb = DATA.mob[mk], d = mb && mb.drops.find(x => x.key === kk);
      if (d) setOwned(d, !col[kk]); else { if (col[kk]) colDrop(kk); else colOn(kk); store.saveCol(); }
      lastQueueSig = ''; render(); return;
    }
    const cm = e.target.closest('[data-colmob]');
    if (cm) { cfg.dropsMob = cfg.dropsMob === cm.dataset.colmob ? null : cm.dataset.colmob; store.save(); render(); return; }
    const tr = e.target.closest('[data-coltier]');
    if (tr) { cfg.dropsTier = cfg.dropsTier === tr.dataset.coltier ? null : tr.dataset.coltier; store.save(); render(); return; }
    if (e.target.closest('#combatTg')) { cfg.combat = cfg.combat === false; store.save(); lastQueueSig = ''; tick(); render(); return; }
    if (e.target.closest('#scrollHeld')) { cfg.scrollHeld = !cfg.scrollHeld; store.save(); lastQueueSig = ''; tick(); render(); return; }
    if (e.target.closest('#colMissing')) { cfg.dropsMissing = !cfg.dropsMissing; store.save(); render(); return; }
    if (e.target.closest('#colExport')) { const t = exportCol(); $('colText').value = t || '(nothing checked yet)'; try { navigator.clipboard.writeText(t); flash('Copied your collection list — paste it to a friend or keep it as a backup.'); } catch (er) { /* ignore */ } return; }
    if (e.target.closest('#colImport')) { const r = importCol($('colText').value || ''); flash(`Imported ${r.items} items for ${r.mobs} monsters` + (r.bad.length ? ` · couldn't match: ${r.bad.slice(0, 3).join('; ')}` : '')); render(); return; }
    if (e.target.closest('#colClear')) { if (confirmClear) { Object.keys(col).forEach(colDrop); store.saveCol(); lastQueueSig = ''; confirmClear = false; render(); } else { confirmClear = true; flash('Press "Clear all" again to really clear your list.'); setTimeout(() => { confirmClear = false; }, 5000); } return; }
  });

  let confirmClear = false;
  const fmt = s => `${Math.floor(s / 60)}m${String(Math.floor(s % 60)).padStart(2, '0')}s`;
  const dur = s => (s < 60 ? '<1m' : s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.floor(s / 60)}m`);
  const POS = ['1st', '2nd', '3rd', '4th'];
  // phone: the game's "pick one" list puts the picked option on top, so counting is confusing — name the option instead
  const optName = o => String((o && (o.label || o.name)) || '').replace(/^(\[[^\]]*\]\s*)+/, '').trim();
  const pickTxt = (o, pos) => (MOBILE ? `Switch to ${optName(o)}` : `Pick ${POS[pos] || 'marked'}`);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const icon = s => `<img src="/assets/icons/skills/${s}.png" alt="${s.slice(0, 2)}" title="${cap(s)}">`;
  const k = n => (n >= 10000 ? Math.round(n / 1000) + 'k' : Math.round(n).toLocaleString());
  const kc = n => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n < 1e4 ? (n / 1000).toFixed(1) : Math.round(n / 1000)) + 'k' : String(Math.round(n)));   // compact, for tight cells

  // value of one pick, counting the walk from the previous stop: what the planner compares
  const pickRate = (o, from, travel) => o.wxp / (o.secs + o.bankSecs + P.leg(travel, from, o)) * 3600;
  // 1.16: whole-plan cost of picking this option instead of the plan's pick (weighted XP/hr; null if unknown)
  const planDelta = x => { const a = lastPlan && lastPlan.alt && lastPlan.alt.get(x); return a ? a.score - lastPlan.chosen.score : null; };
  const deltaTxt = d => (d === null ? '' : Math.abs(d) < 15 ? 'same' : (d > 0 ? '+' : '−') + kc(Math.abs(d)));
  const lockOf = o => (cfg.locks || {})[o.rowSig];
  const isLocked = o => !!lockOf(o) && lockOf(o) === optKey(o.src);
  // is rerolling this row worth the credits? 'worth' | 'save' (not worth it) | 'credits' (can't afford)
  const rerollVerdict = r => {
    const extra = r.gain * (r.hrs || 0) * rerollTrust().f, cr = lastQueue && lastQueue.credits, cv = creditBudget().value;
    const v = r.cost && cr !== null && cr !== undefined && cr - r.cost < (cfg.creditReserve || 0) ? 'credits' : extra <= 0 || (r.cost && extra < r.cost * cv) ? 'save' : 'worth';
    return { v, extra };
  };
  const rerollFor = sig => (cfg.showRerollHint !== false && rerollList().find(r => r.sig === sig && rerollVerdict(r).v === 'worth')) || null;
  // 1.16: rank the rows worth rerolling by how much a reroll is likely to add. Shade s1 = darkest (best bet),
  // s3 = palest (least gain). With only two, they get the darkest and the palest so the difference shows.
  const RR_NAME = { s1: 'Best reroll', s2: 'Second-best reroll', s3: 'Smallest gain of the rerolls' };
  function rerollShade(sig) {
    const w = rerollList().filter(r => rerollVerdict(r).v === 'worth').sort((a, b) => b.gain - a.gain);
    const i = w.findIndex(r => r.sig === sig); if (i < 0) return null;
    const map = w.length === 1 ? ['s1'] : w.length === 2 ? ['s1', 's3'] : ['s1', 's2', 's3'];
    const cls = map[Math.min(i, map.length - 1)];
    return { cls, name: RR_NAME[cls], rank: i + 1, of: w.length };
  }
  // small corner mark: red ! = short on materials, purple dot = monster still has unique drops you're missing
  const cornerMark = x => x.simFood > 0 && cfg.showMatWarn !== false ? `<span class="cn mat" title="${esc(`Food runs out during this task (~${Math.ceil(x.simFood)} short) — do a Cook task first`)}">!</span>`
    : (x.simShort !== undefined ? x.simShort : x.matShort) && cfg.showMatWarn !== false ? `<span class="cn mat" title="${esc(x.simShort ? x.simNote : x.note || 'Short on materials')}">!</span>`
    : x.colMiss && cfg.showDropDots !== false ? `<span class="cn drop" title="${esc(x.colNote || 'Missing unique drops')}"></span>` : '';
  const questFinishes = x => !!(x && x.qn && x.qm && x.qn >= x.qm);
  const questText = x => x.qLives && x.qLives.length > 1 ? x.qLives.map(e => questText({ qn: e.n, qm: e.m, qName: e.name, qxp: e.xp })).join(' + ') : questFinishes(x) ? `Finishes ${x.qName || 'the quest'}${x.qxp ? ` (+${k(x.qxp)} XP reward)` : ''}` : `${x.qName || 'Quest'} — step ${x.qn} of ${x.qm}`;
  // a quest step that counts right now: the step you're on (not a later one, not one this plan already does elsewhere)
  const questMatters = x => !!(x && x.qLive);
  // 2.1.1: walk the plan in run order with your real step per quest. An option only counts as a quest step if it's the step
  // you'll be on when that task runs. Later steps show and count as ordinary tasks.
  function markQuests(slots, lp, ptr) {
    if (!lp) return;
    const run = { ...ptr }, hit = lp.chosen.questHit || new Map(), done = new Set();
    for (const hs of hit.values()) hs.forEach(e => done.add(e.k + '#' + e.n));
    lp.chosen.order.forEach(o => {
      const hs = hit.get(o) || [], mine = new Set(hs.map(e => e.k + '#' + e.n));
      (slots.find(sl => sl.includes(o)) || [o]).forEach(x => {
        const live = x === o ? hs : (x.qs || []).filter(e => { const cur = run[e.k] !== undefined ? run[e.k] : (e.future ? null : e.n), id = e.k + '#' + e.n; return !e.off && cur === e.n && (!done.has(id) || mine.has(id)); });
        const e = live[0] || null;
        x.qLives = live; x.qLive = e; x.qLate = e ? null : (x.qs || []).find(y => !y.off && (run[y.k] === undefined ? y.future : y.n > run[y.k])) || null; x.quest = !!e; x.qxp = live.reduce((a, y) => a + y.xp, 0); x.qNote = live.map(y => y.note).filter(Boolean).join('\n');
        x.qk = e ? e.k : null; x.qn = e ? e.n : null; x.qm = e ? e.m : null; x.qName = e ? e.name : null;
      });
      hs.forEach(e => { run[e.k] = e.n + 1; });
    });
  }
  // Which step you're on, per quest. The game marks the current step in a task's tooltip; when no task in the queue shows it,
  // use what was seen last: a "Quest step: X (2/5)" chat line, the Dashboard's Quests tab, or the task that just did a step.
  let qMem = {}, qCur = [];
  const qChat = new Set();
  function readQuestSteps(q) {
    const before = JSON.stringify(qMem), now = Date.now(), put = (k2, n, x) => { if (!qMem[k2] || qMem[k2].n !== n) qMem[k2] = { n, t: now, ...x }; };
    document.querySelectorAll('.chat-msg-game').forEach(el => {
      const m = (el.textContent || '').match(/Quest step:\s*(.+?)\s*\((\d+)\/(\d+)\)/); if (!m || qChat.has(m[0])) return;
      qChat.add(m[0]); const k2 = m[1].toLowerCase(); if (!qMem[k2] || qMem[k2].n <= Number(m[2])) put(k2, Number(m[2]) + 1);
    });
    if (dash.quests) dash.quests.list.forEach(x => { const k2 = x.name.toLowerCase(), e = qMem[k2]; if (x.ready) { if (QBYNAME[k2]) put(k2, QBYNAME[k2].steps.length + 1); } else if (x.of && (!e || now - dash.quests.t < 3000 || (dash.quests.t > e.t && x.done + 1 > e.n))) put(k2, x.done + 1); });
    const all = [q.current, ...q.slots.flat()].filter(Boolean).flatMap(o => o.quests || []);
    const cur = ((q.current && q.current.quests) || []).filter(e => !e.future);
    for (const e of qCur) if (qMem[e.k] && qMem[e.k].n === e.n && !all.some(x => x.k === e.k && !x.future)) put(e.k, e.n + 1, { was: e.n });
    const on = {}, later = {};
    all.forEach(e => { const t = e.future ? later : on; t[e.k] = Math.min(t[e.k] || 1e9, e.n); });
    for (const [k2, n] of Object.entries(on)) put(k2, n);
    for (const [k2, n] of Object.entries(later)) if (on[k2] === undefined && qMem[k2] && qMem[k2].n >= n) { const w = qMem[k2].was; if (w && w < n) put(k2, w); else delete qMem[k2]; }   // greyed out in the game: you're not there yet
    qCur = cur;
    if (JSON.stringify(qMem) !== before) set({ swQStep: qMem });
  }
  const questPtrFor = q => {   // the step each quest will be on once the current task is finished
    const p = Object.fromEntries(Object.entries(qMem).map(([k2, e]) => [k2, e.n]));
    ((q.current && q.current.quests) || []).forEach(e => { if (!e.future) p[e.k] = e.n + 1; });
    return p;
  };
  // 1.22.1: Quest focus — do ONE quest at a time. Every task for that quest (any step, every copy of a step) counts
  // cfg.questFocusBoost % more, so they get picked and, being at the same spot, run back to back with no walking in
  // between. A 2nd copy of a step still pays no quest reward (only normal XP); the boost is for the walking it saves.
  // Other quests' tasks lose their quest reward share and their "keep quest" flag, so they don't pull the plan around.
  function applyQuestFocus(po, ptr, have) {
    const f = cfg.questFocus;
    if (!f || !po || !po.qs) return;
    po.qs.forEach(e => { if (e.k !== f) e.off = true; });
    po.quest = po.qs.some(e => !e.off && !e.future);
    // 2.1.1: only the step you're on (any copy of it) and steps that follow on from it in this queue; not late steps
    if (po.qs.some(e => !e.off && (!e.future || questReach(e, ptr, have) === 'now'))) {
      const m = 1 + (cfg.questFocusBoost ?? 30) / 100;
      po.wxp *= m; if (po.wxpFull) po.wxpFull *= m; po.qfocus = true;
      po.colNote = `Quest focus +${cfg.questFocusBoost ?? 30}%` + (po.colNote ? ' · ' + po.colNote : '');
    }
  }
  function questChoices() {   // quests that have a task in the queue right now (and the focused one, even if not)
    const m = new Map();
    (lastSlots || []).forEach(sl => sl.forEach(x => new Set((x.qs || []).map(y => y.k)).forEach(k2 => { const ys = x.qs.filter(y => y.k === k2), e = m.get(k2) || { k: k2, name: ys[0].name, n: 0, steps: new Set() }; e.n++; ys.forEach(y => e.steps.add(y.n)); m.set(k2, e); })));
    if (cfg.questFocus && !m.has(cfg.questFocus)) m.set(cfg.questFocus, { k: cfg.questFocus, name: cfg.questFocusName || cfg.questFocus, n: 0, steps: new Set() });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }
  // 1.22: why the Coach took this option over the next-best one in its row: the whole-plan difference and the main reason
  function whyPick(o, slot) {
    if (!lastPlan || !slot) return null;
    const ch = lastPlan.chosen, others = slot.filter(x => x !== o);
    if (!others.length) return null;
    const nm = x => shortName(x.label);
    if (isLocked(o)) return { tag: 'yours', tie: true, text: 'Your pick (tap its box again to let the Coach choose).' };
    let best = null;
    for (const x of others) { const a = lastPlan.alt && lastPlan.alt.get(x); if (a && (!best || a.score > best.a.score)) best = { x, a }; }
    if (!best) {
      if (o.autoLucky) return { tag: 'lucky', text: 'Lucky task near your best tier — always picked.' };
      const poor = others.find(x => x.poorTo);
      if (poor) return { tag: 'more XP', text: `${nm(o)} pays clearly more than ${nm(poor)}, per hour and in total.` };
      const lowX = others.find(x => x.low);
      return lowX ? { tag: 'skip', text: `${nm(lowX)}: ${lowX.note}` } : null;
    }
    const { x, a } = best, c = a.c, pct = ch.score > 0 ? (ch.score - a.score) / ch.score * 100 : 0;
    const vs = `Picked over ${nm(x)}`;
    if (pct < -0.05) {   // the planner keeps lucky / quest picks if the plan stays within cfg.keepFlaggedPct of the best
      const own = o.lucky ? 'a lucky task' : questMatters(o) ? 'your current quest step' : null;
      if (own) return { tag: `${o.lucky ? 'lucky' : 'quest'} kept`, text: `${vs}: the other is ${(-pct).toFixed(1)}% better, but this one is ${own} and it's within your ${cfg.keepFlaggedPct}% "keep lucky/quest" setting.` };
      return { tag: '≈ tie', tie: true, text: `${vs}: the other is ${(-pct).toFixed(1)}% better on its own, but taking it changes the rest of the plan and drops a lucky or quest pick elsewhere — about even.` };
    }
    if (o.qfocus && !x.qfocus && pct >= 1.5) return { tag: `focus +${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`, text: `${vs}: it's a ${o.qName || 'focus quest'} task (Quest focus${o.qn && x.qn !== o.qn ? '' : ''}) — same spot as the others, so no walking in between.` };
    if (pct < 1.5) return { tag: '≈ tie', tie: true, text: `${vs}: within ${Math.max(0, pct).toFixed(1)}% of plan XP/hr — either is fine.` };
    const p = `+${pct < 10 ? pct.toFixed(1) : Math.round(pct)}%`;
    const sz = m => (!m ? 0 : m.size !== undefined ? m.size : m.length || 0);
    let tag = 'XP/h', why = 'it earns more XP per hour once walking and bank trips are counted';
    if (c) {
      const fo = c.foodOut && [...c.foodOut.keys()][0];
      if (sz(c.foodOut) > sz(ch.foodOut)) { tag = 'food'; why = `with the other one your food runs out${fo ? ` during ${nm(fo)}` : ''}, and kills after that count much less`; }
      else if (sz(c.short) > sz(ch.short)) { tag = 'mats'; why = 'with the other one a processing task runs short on materials'; }
      else if (sz(c.wasted) > sz(ch.wasted)) { tag = 'scroll'; why = 'with the other one a Bard/Discover task is wasted (scroll)'; }
      else if ((ch.lump || 0) > (c.lump || 0) + 1) { tag = 'quest'; why = 'it moves your quest forward'; }
      else if (x.low) { tag = 'skip'; why = x.note || 'the other option isn\'t worth doing'; }
      else if (c.walk - ch.walk > 45) { tag = 'walk'; why = `about ${dur(c.walk - ch.walk)} less walking over the queue`; }
      else if ((o.tierF || 1) > (x.tierF || 1) + 1e-6) { tag = 'tier'; why = 'it\'s closer to your best tier'; }
    }
    return { tag: `${tag} ${p}`, text: `${vs} by ${p} of plan XP/hr: ${why}.` };
  }
  function stepWhy(o, from, travel) {
    const slot = lastSlots && lastSlots.find(sl => sl.includes(o));
    const xp = o.xp + o.slayXp;
    let html = `<div class="m">≈ ${k(xp)} XP${o.slayXp ? ` (${k(o.slayXp)} Slay)` : ''} · worth ~${k(pickRate(o, from, travel))}/hr with walking${o.qxp ? ` + ${k(o.qxp)} quest reward` : ''}</div>`;
    const wp = whyPick(o, slot);
    if (wp) html += `<div class="m" style="color:${wp.tie ? '#9aa3bf' : '#f2c75c'}">Why: ${esc(wp.text)}</div>`;
    if (slot && slot.length > 1) {
      const others = slot.filter(x => x !== o).map(x => `<button class="btn" data-lock="${esc(o.rowSig)}" data-opt="${esc(optKey(x.src))}" title="Use this option for this slot instead — the plan re-orders around it" style="margin:2px 4px 0 0;padding:1px 6px;font-size:11px">↺ ${esc(x.label.replace(/^(\[[^\]]*\]\s*)+/, ''))}${x.lucky ? ' (lucky)' : ''} ~${k(pickRate(x, from, travel))}/hr${x.qxp ? ` + ${k(x.qxp)} quest reward` : ''}</button>`);
      html += `<div class="m" style="opacity:.9">Other picks here (click to use instead):<br>${others.join('')}</div>`;
    }
    if (isLocked(o)) {
      html += `<div class="m" style="color:#f2c75c">🔒 Your pick for this slot <button class="btn" data-unlock="${esc(o.rowSig)}" style="padding:1px 6px;font-size:11px">let the Coach choose again</button></div>`;
    }
    return html;
  }
  const shortName = l => l.replace(/^(\[[^\]]*\]\s*)+/, '').replace(/^[A-Za-z]+\s+(?=[\d,]+\s)/, '').replace(/\b(Feeble|Dire|Savage|Fell|Ancient|Chaos)\s+/, (m0, t) => ({ Feeble: 'F.', Dire: 'D.', Savage: 'S.', Fell: 'Fe.', Ancient: 'A.', Chaos: 'C.' })[t] + ' ').replace(/\s+/g, ' ');
  const tierOf = l => (l.match(/\[T(\d+)\]/) || [])[1];
  const mmss = s2 => s2 < 1 ? '0:00' : `${Math.floor(s2 / 60)}:${String(Math.round(s2 % 60)).padStart(2, '0')}`;
  // 2.1.1: each quest you're on: the step, and which task does it (then the next one in a row, if that's in the queue too)
  function questCard(chosen, live) {
    const cur = (lastQueue && lastQueue.current && lastQueue.current.quests) || [], ks = new Map();
    cur.concat((lastSlots || []).flat().flatMap(x => x.qs || [])).forEach(e => ks.set(e.k, { name: e.name, m: e.m }));
    if (dash.quests) dash.quests.list.forEach(x => { const k2 = x.name.toLowerCase(); if (!x.ready && qMem[k2] && !ks.has(k2)) ks.set(k2, { name: x.name, m: x.of }); });
    const where = st => { if (!st) return ''; const t = st.slice(2); return st[0] === 'K' ? 'Kill ' + mobPretty(t) : st[0] === 'R' ? 'Raid' : t; };
    const rows = [], off = []; let unknown = 0;
    for (const [k2, i] of ks) {
      if (cfg.questFocus && cfg.questFocus !== k2) continue;
      const on = qMem[k2] && qMem[k2].n; if (!on) { unknown++; continue; } if (on > i.m) continue;
      const qq = QBYNAME[k2], at = [];
      if (cur.some(e => e.k === k2 && !e.future)) at.push(`step ${on}: doing it now`);
      chosen.order.forEach((o, j) => (o.qLives || []).forEach(e => { if (e.k === k2) at.push(`step ${e.n}: Task ${live[j] ? live[j].pos : o.slotNo}${e.n === e.m ? ' (finishes it)' : ''}`); }));
      let line = at.join(' → ');
      if (!at.length) { const x = (lastSlots || []).flat().find(y => (y.qLives || []).some(e => e.k === k2)); if (x) line = `Task ${x.slotNo} has it (${optName(x)}), but the pick there is worth more`; }
      const h = `<li><b>${esc(i.name)}</b> · on step ${on} of ${i.m}${qq && qq.steps[on - 1] ? `: ${esc(where(qq.steps[on - 1]))}` : ''}<div class="m" style="color:${line ? 'var(--blue)' : 'var(--l3)'}">${esc(line || 'not in your queue yet')}</div></li>`;
      (line ? rows : off).push(h);
    }
    if (!rows.length && !off.length && !unknown) return '';
    return `<div class="dothis quests"><div class="dh">Your quests</div><ol>${rows.join('')}${rows.length > 2 ? '' : off.slice(0, 3).join('')}</ol>${unknown ? `<div class="dm">${unknown} more: step not seen yet, so nothing is suggested. Open the Dashboard's Quests tab once to fill it in.</div>` : ''}</div>`;
  }
  function planHtml() {
    const fs = cfg.focusSet || [];
    const bfT = bankFoodTotal();
    const dsc = dash.scrolls && Date.now() - dash.scrolls.t < 6 * 3600e3 ? dash.scrolls : null;
    const lp = lastPlan, rw = lp ? runwaySecs() : null;
    const stat = (label, val, cls = '', tip = '') => `<div class="st2 ${cls}" title="${esc(tip)}"><span>${label}</span><b>${val}</b></div>`;
    const foodBad = bfT !== null && bfT < cfg.foodMin;
    const xph = lp ? lp.chosen.xph : null;
    let html = `<div class="sum" title="Estimated XP per hour for this plan">
      <div class="cap">XP per hour</div>
      <div class="big">${xph === null ? '—' : xph >= 1e6 ? (xph / 1e6).toFixed(2) + '<small>M</small>' : xph >= 1e4 ? Math.round(xph / 1000) + '<small>k</small>' : Math.round(xph).toLocaleString()}</div>
      <div class="trio">
        <div title="Total walking between tasks in this plan"><span>Walking</span><b>${lp ? mmss(lp.chosen.walk) : '—'}</b></div>
        <div title="Time until the queue runs out"><span>Queue left</span><b>${rw === null ? '—' : dur(rw)}</b></div>
        <div class="${foodBad ? 'bad' : ''}" title="${esc((foodBad ? `Under ${cfg.foodMin}: Slay waits, Fish/Cook come first` : `Keeping ${cfg.foodMin}+ cooked food in the bank`) + (lp && lp.chosen.foodEnd !== null && lp.chosen.foodEnd !== undefined ? `\nAfter this queue: ~${Math.max(0, Math.round(lp.chosen.foodEnd))} (Slay tasks eat it, Cook tasks add it; lowest point ~${Math.max(0, Math.round(lp.chosen.foodLow))})` : ''))}"><span>Bank food${lp && lp.chosen.foodEnd !== null && lp.chosen.foodEnd !== undefined ? ' → after' : ''}</span><b style="${lp && lp.chosen.foodLow !== undefined && lp.chosen.foodLow !== null && lp.chosen.foodLow < cfg.foodMin ? 'color:var(--orange)' : ''}">${bfT === null ? '—' : bfT.toLocaleString()}${lp && lp.chosen.foodEnd !== null && lp.chosen.foodEnd !== undefined ? ` → ${Math.max(0, Math.round(lp.chosen.foodEnd)).toLocaleString()}` : ''}</b></div>
      </div></div>`;
    const chip = (id, on, label, tip) => `<button class="chip ${on ? 'on' : 'off'}" ${id ? `id="${id}"` : 'disabled'} title="${esc(tip)}">${label}</button>`;
    html += `<div class="chips">
      ${chip('combatTg', cfg.combat !== false, 'Combat<i></i>', 'Turn Slay/combat tasks on or off')}
      ${dsc ? chip(null, dsc.count === 0, `📜 ${dsc.count} scroll${dsc.count === 1 ? '' : 's'}`, `From the game's Dashboard. While you hold a scroll, more Bard isn't counted.\nStops: ${dsc.list.map(x => x.name + ' ' + x.prog + ': ' + x.wps.join(', ')).join(' | ')}`)
        : chip('scrollHeld', !!cfg.scrollHeld, 'Scroll held<i></i>', "Bard rolls a scroll, Discover uses it. Open the Scrolls tab of the game's Dashboard once and this fills in by itself.")}
      ${chip(null, true, `${cfg.invSlots || 36} per bank trip`, 'Bank trips are counted per full inventory (change on the Overlay tab)')}
    </div>`;
    html += `<div class="fbar"><span class="fl" title="Skills you don't pick count ${Math.round((1 - cfg.nonFocusWeight) * 100)}% less">Focus${fs.length ? `<em>others −${Math.round((1 - cfg.nonFocusWeight) * 100)}%</em>` : '<em>none</em>'}</span><div class="fic">${FOCUSABLE.map(s2 => `<button class="sk ${isFocus(s2) ? 'on' : ''}" data-focus="${s2}" title="${cap(s2)}${isFocus(s2) ? ' (click to remove)' : ' (click to add)'}">${icon(s2)}</button>`).join('')}</div></div>`;
    {   // 1.22.1: Quest focus — one quest at a time, stack its steps
      const qc = questChoices();
      if (qc.length || cfg.questFocus) {
        html += `<div class="fbar"><span class="fl" title="Do one quest at a time: its tasks count +${cfg.questFocusBoost ?? 30}% and run back to back at the same spot. Other quests' rewards are ignored.">Quest<em>${cfg.questFocus ? 'focus on' : 'all'}</em></span><div class="fic" style="flex-wrap:wrap;gap:4px">` +
          qc.map(e => `<button class="chip ${cfg.questFocus === e.k ? 'on' : 'off'}" data-qfocus="${esc(e.k)}" data-qname="${esc(e.name)}" title="${esc(`${e.name}: ${e.n} option${e.n === 1 ? '' : 's'} in your queue${e.steps.size ? ` (step ${[...e.steps].filter(Boolean).sort((a, b) => a - b).join(', ')})` : ''}\n${cfg.questFocus === e.k ? 'Tap to stop focusing it' : 'Tap to focus this quest'}`)}">${esc(e.name.replace(/^The\s+/i, ''))}${e.n ? ` ·${e.n}` : ''}</button>`).join('') +
          `</div></div>`;
      }
    }
    if (!lp) return html + `<div class="msg">${esc(lastReason || 'Waiting for your task queue…')}</div>`;
    const { chosen, top, travel, start } = lp;
    const live = lastLive || [];
    const todo = chosen.order.filter((o, i) => !(live[i] && live[i].done)).length;
    if (sess && sess.raidingNow && sess.raid) html += `<div class="status good sl" style="color:var(--purple)">In a raid (${cap(sess.raid.s)} +${k(sess.raid.xp)} XP) — counted as working, the queue waits</div>`;
    html += todo ? `<div class="status todo sl">${todo} slot${todo > 1 ? 's' : ''} to change</div>`
                 : '<div class="status good sl">Your queue matches the plan</div>';
    if (MOBILE && todo) {   // phone: just the moves to make, in plain words
      const lines = [];
      chosen.order.forEach((o, i) => {
        const L = live[i]; if (!L || L.done) return;
        const bits = [];
        if (!L.o.selected) bits.push(`switch to <b>${esc(optName(o))}</b>${o.lucky ? ' (lucky)' : ''}${questMatters(o) ? ` <span class="qln" style="display:inline">quest step ${o.qn}/${o.qm}</span>` : ''}`);
        if (L.pos !== i + 1) bits.push(`move it to spot <b>${i + 1}</b>`);
        if (bits.length) lines.push(`<li><span class="dn">Task ${L.pos}</span> ${bits.join(', then ')}</li>`);
      });
      if (lines.length) html += `<div class="dothis"><div class="dh">Do this</div><ol>${lines.join('')}</ol><div class="dm">Tap a task in the game to open its list — the Coach's pick is marked there.</div></div>`;
    }
    if (MOBILE) html += questCard(chosen, live);
    html += '<ol class="cp">';
    let prev = start;
    chosen.order.forEach((o, i) => {
      const prevNode = prev;
      const w = P.leg(travel, prev, o); prev = P.endOf(o);
      const L = live[i];
      const sel = L ? L.o.selected : o.src.selected, pos = L ? L.pos : o.slotNo, oi = L ? L.o.pos : o.src.pos;
      const done = L ? L.done : false;
      const wasted = (chosen.wasted || []).includes(o);
      const act = done ? 'Set' : [pos === i + 1 ? '' : `Move ${pos} → ${i + 1}`, sel ? '' : pickTxt(o, oi)].filter(Boolean).join(' · ');
      const tags = (o.lucky ? (o.autoLucky ? `<span class="tag lucky" title="${esc(`Lucky and ${o.luckyGap ? o.luckyGap + ' tier' + (o.luckyGap > 1 ? 's' : '') + ' under' : 'at'} your best — always picked (within ${cfg.luckyTiers} tiers, ⚙ to change)`)}">Lucky · always</span>` : '<span class="tag lucky">Lucky</span>') : '') +
        (questMatters(o) ? `<span class="tag quest" title="${esc(questText(o) + (o.qNote ? '\n' + o.qNote : ''))}">Quest ${o.qn}/${o.qm}</span>` : '') +
        (isLocked(o) ? '<span class="tag fz" title="Your pick — click it again to let the Coach choose">Your pick</span>' : '') +
        (o.paired ? `<span class="tag pair" title="${esc(`One of your Slay pair — counts +${cfg.pairBoost || 0}% (Mobs tab)`)}">Pair</span>` : '') +
        (rerollFor(o.rowSig) ? `<span class="tag rrt ${(rerollShade(o.rowSig) || {}).cls || ''}" title="${esc(`${(rerollShade(o.rowSig) || {}).name || 'Reroll'}. Rerolling this row is worth it: ~${k(rerollVerdict(rerollFor(o.rowSig)).extra)} XP over this queue. Details under Reroll advisor.`)}">Reroll</span>` : '');
      const nt = o.matShort && o.simShort !== undefined ? (o.simShort ? o.simNote : '') : o.simShort ? o.simNote : o.note;
      const warn = [nt, o.simFood > 0 ? `Food runs out during this task (~${Math.ceil(o.simFood)} short) — do a Cook task first` : '', wasted ? (o.skill === 'discover' ? 'No treasure scroll held — Discover has nothing to dig up. Run a Bard task first or reroll' : (chosen.scrollFull || []).includes(o) ? `You have ${cfg.scrollMax} or more scrolls: Discover first or reroll` : 'Your scrolls are nearly full: Discover first or reroll') : ''].filter(Boolean);
      // the slot's options side by side: walk to the nearest bank and value per hour, so the choice is easy
      const slot = (lastSlots && lastSlots.find(sl => sl.includes(o))) || [o];
      const cells = slot.map(x => {
        const on = x === o, bankS = x.node.w / travel.speed, nb = NO_BANK.includes(x.skill);
        const sk2 = x.skill === 'kill' ? 'slay' : x.skill, tr = tierOf(x.label);
        const dl = on ? null : planDelta(x);
        const tip = `${x.label} @ ${x.node.name}${dl !== null ? `\nWhole plan if you pick this: ${deltaTxt(dl) === 'same' ? 'about the same' : deltaTxt(dl) + ' weighted XP/hr'} (walking, order, bank trips, quests and materials re-worked)` : ''}\nThis stop alone: ~${k(pickRate(x, prevNode, travel))}/h incl. the walk here\n≈ ${k(x.xp + x.slayXp)} XP${x.slayXp ? ` (${k(x.slayXp)} Slay)` : ''} · ~${Math.round(x.secs / 60)}m work${x.tierF < 1 ? `\nTier focus: ${x.tierGap} tier${x.tierGap > 1 ? 's' : ''} under your best → counts ×${x.tierF.toFixed(2)}` : ''}\nBank: ${mmss(bankS)} walk (${x.node.w}px)${nb ? ' — no bank trips' : ` · ${x.bankTrips} load${x.bankTrips === 1 ? '' : 's'} of ${cfg.invSlots || 36} → ${x.bankWalks} bank walk${x.bankWalks === 1 ? '' : 's'} (${mmss(x.bankSecs)})${x.end ? ', ends at the bank' : ''}${x.via ? ', picks materials up at the bank on the way in' : ''}`}${x.gameNote ? '\n' + x.gameNote : ''}${x.scrollStop ? '\n📜 A treasure-scroll stop is here' : ''}${x.qNote ? '\n' + x.qNote : ''}${x.colNote ? '\n' + x.colNote : ''}${x.note ? '\n⚠ ' + x.note : ''}${on ? (isLocked(x) ? '\n🔒 Your pick — click to let the Coach choose' : '\nThe Coach\'s pick') : '\nClick to use this instead'}`;
        const attrs = on ? (isLocked(x) ? `data-unlock="${esc(o.rowSig)}"` : '') : `data-lock="${esc(o.rowSig)}" data-opt="${esc(optKey(x.src))}"`;
        return `<button class="oc${on ? ' on' : ''}${x.low ? ' lo' : ''}${x.lucky ? ' lk' : ''}${questMatters(x, chosen) ? ' qs' : ''}" ${attrs} title="${esc(tip)}">${on && isLocked(x) ? '<span class="pin"></span>' : ''}<span class="on1">${cornerMark(x)}${icon(sk2)}${tr !== undefined ? `<i>T${tr}</i>` : ''}<em>${esc(shortName(x.label))}</em>${x.scrollStop ? '<span title="Treasure-scroll stop">📜</span>' : ''}</span><span class="on2"><span class="${nb ? 'nb' : ''}">${nb ? 'no bank' : 'bank ' + mmss(bankS)}</span>${dl !== null ? `<span class="dl${dl > 15 ? ' up' : Math.abs(dl) < 15 ? ' eq' : ''}">${deltaTxt(dl)}</span>` : `<span>${kc(pickRate(x, prevNode, travel))}/h</span>`}</span></button>`;
      }).join('');
      html += `<li class="st ${done ? 'ok' : 'do'}"><div class="r1"><b>${i + 1}</b><span class="a ${done ? 'ok' : ''}">${esc(act)}</span>${tags}<span class="w" title="Walk here from the previous stop">${w < 1 ? 'same spot' : 'walk ' + mmss(w)}</span></div>
        <div class="ocs">${cells}</div>${slot.filter(x => questMatters(x, chosen)).sort((a, b) => (b === o) - (a === o)).map(x => `<div class="qln${x === o ? (questFinishes(x) ? ' fin' : '') : ' off'}" title="${esc(x.qNote || '')}">${x === o ? '' : 'Option: '}${esc(questText(x))}</div>`).join('')}${o.qLate ? `<div class="m qlate">Picked for XP only: its quest step (${esc(o.qLate.name)} ${o.qLate.n}/${o.qLate.m}) comes later</div>` : ''}${o.skill === 'kill' && weakTo((parseName(o.label) || {}).what).length ? `<div class="m" style="margin-left:30px">Weak to ${weakTxt(parseName(o.label).what)}</div>` : ''}${o.simFed ? `<div class="qln" style="color:var(--green)">${esc(o.simNote)}</div>` : ''}${warn.length ? `<div class="wn" title="${esc(warn.join('\n'))}">${esc(warn.join(' · '))}</div>` : ''}</li>`;
    });
    html += '</ol>' + parkHtml() + '<div class="key"><span><i style="box-shadow:inset 0 0 0 1.5px var(--gold)"></i>Lucky</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--blue)"></i>Quest step</span><span><i style="background:var(--sel)"></i>Plan pick</span><span><b class="cn mat" style="position:static">!</b>Low materials</span><span><b class="cn drop" style="position:static"></b>Missing drops</span><span><b style="color:#ff8a80">−280</b>&nbsp;whole plan loses 280/h if you pick it</span><span><b class="rrh s1" style="width:14px;height:14px;font-size:10px;box-shadow:none">↻</b><b class="rrh s2" style="width:14px;height:14px;font-size:10px;box-shadow:none">↻</b><b class="rrh s3" style="width:14px;height:14px;font-size:10px;box-shadow:none">↻</b>Reroll (darker = bigger gain)</span></div>';
    if (top !== chosen) html += `<div class="alt">Without the extra lucky/quest picks: ${k(top.xph)}/hr (keeping them costs ~${k(top.xph - chosen.xph)}/hr).</div>`;
    html += '<details class="more"><summary>Reroll advisor and details</summary>';
    if (dash.quests && dash.quests.list.length) html += '<div class="sec" style="margin-top:4px">Active quests (game Dashboard)</div>' + dash.quests.list.map(x => `<div class="m"><b style="color:var(--l1)">${esc(x.name)}</b> ${x.done}/${x.of} · ${esc(x.type)} ${esc(x.step)} · ${esc(x.reward)}</div>`).join('');
    if (dsc) html += '<div class="sec">Treasure scrolls (game Dashboard)</div>' + dsc.list.map(x => `<div class="m">${esc(x.name)} ${esc(x.prog)}: 📍 ${esc(x.wps.join(', '))}</div>`).join('');
    // reroll advisor
    html += '<div class="sec" style="margin-top:4px">Reroll advisor</div>';
    const rl = rerollList(), evOn = !!(rerollEV && rerollEV.ok);
    html += `<div class="m" style="margin-bottom:4px">${evOn ? 'Based on what a reroll would likely bring, from the task offers you\'ve seen.' : rerollEV === null && offers.list.length >= 30 ? 'Working out what rerolls would likely bring…' : `Rough check for now (${offers.list.length}/30 task offers logged before it can estimate what a reroll brings).`}</div>`;
    if (reroll === null && !evOn) html += '<div class="m">Working it out…</div>';
    else if (!rl.length) html += `<div class="m">${evOn ? 'No row is likely to come back better after a reroll — keep your credits.' : 'No slot is dragging the plan down — no reroll needed right now.'}</div>`;
    else {
      rl.forEach(r => {
        const v = rerollVerdict(r), extra = v.extra;
        const verdict = v.v === 'credits' ? '<span class="warn">not enough credits</span>'
          : v.v === 'save' ? `<span class="m">only ~${k(extra)} XP for ${r.cost} credits — save them</span>`
          : `<b style="color:var(--green)">worth it</b> (~${k(extra)} XP over this queue${r.cost ? ` for ${r.cost} credits` : ''})`;
        const sh = rerollShade(r.sig);
        html += `<div class="rr ${sh ? sh.cls : ''}"><b>Position ${r.pos}</b>${sh ? ` · <span title="Darker = more XP/hr from rerolling">${esc(sh.name)}</span>` : ''} · ${esc(r.label)} · ${verdict}<div class="m">${r.ev ? `A reroll here would likely add ~${Math.round(r.gain).toLocaleString()} weighted XP/hr to the plan${r.pBetter !== undefined ? `, and comes back better ${Math.round(r.pBetter * 100)}% of the time` : ''} (${esc(r.why)}).` : `This slot's best option costs you ~${Math.round(r.gain).toLocaleString()} weighted XP/hr (${esc(r.why)}).`} Pick the option you'd keep first — a reroll keeps your picked option and replaces the other two.</div></div>`;
      });
    }
    html += creditHtml();
    html += `<div class="alt">Combat speed: ${cfg.secPerHp.toFixed(2)} s per monster HP (auto-measured; monsters with 10+ tracked kills use their own numbers) · Vigor ${lastPlan.vigor} · From: ${esc(lastPlan.start.name)}</div></details>`;
    return html;
  }
  function overlayHtml() {
    const row = (key, title, sub, def = true) => { const on = cfg[key] === undefined ? def : cfg[key] !== false; return `<label class="ovr"><input type="checkbox" data-ovk="${key}" ${on ? 'checked' : ''}><span><b>${title}</b><small>${sub}</small></span></label>`; };
    // 1.19: what the overlay can see right now, to help when it goes missing
    const qn = lastQueue ? lastQueue.slots.length : 0, ovn = ($('ov') || { children: [] }).children.length, hid = ($('ov') ? [...$('ov').children].filter(e => e.classList.contains('tth')).length : 0);
    const diag = `<div class="m" style="margin-bottom:6px">Right now: ${qn ? `${qn} queue row${qn > 1 ? 's' : ''} found` : '<span class="warn">no queue rows on the page (is the queue panel open?)</span>'} · ${ovn} overlay item${ovn === 1 ? '' : 's'} drawn${hid ? ` · <span class="warn">${hid} hidden under a game pop-up (${esc([...new Set(tipHiders)].slice(0, 2).join(', ') || '?')})</span>` : ''}${lastQueue && lastQueue.bar ? ' · New Tasks bar found' : ''}.</div>`;
    return diag + `<div class="sec" style="margin-top:0">On the game's queue</div>
      ${row('sidecar', 'Step circles', 'Big numbers left of the queue: green = set, yellow = move/pick')}
      ${row('quickPick', 'Quick-pick boxes', 'Activity icons left of each circle — tap one to make it the pick. Gold = lucky, blue = quest step, white dot = your pick')}
      ${row('showQuestTags', 'Quest labels', 'Blue label left of a row that moves a quest forward: quest name and step, or "finishes". Outlined = an option you didn\'t pick')}
      ${row('showMatWarn', 'Low-materials warning', 'Red ! on a processing option when you don\'t have enough materials (it would use scrap for half XP)')}
      ${row('parking', 'Parking hints (New Tasks bar)', 'Suggestions only. Dashed P? = you could park this row (its quest step comes later); grey P = parked and waiting (or an extra copy); blue ring ↑ up? = a parked step you could bring back up')}
      ${row('showRerollHint', 'Reroll hint', 'Orange ↻ left of a row when the reroll advisor says rerolling it is worth the credits')}
      ${row('showDropDots', 'Missing-drop dots', 'Purple dot on a Slay option when that monster still has unique drops you don\'t have')}
      ${row('hideUnderTips', 'Get out of the way of game pop-ups', 'Anything of the Coach\'s that sits on top of a game pop-up fades out until it closes')}
      ${row('hideOnApps', 'Hide while a game app is open', 'Opening Bank, Quests, Collections or anything else on the left side hides everything on this list and the task timer until you close it. The Dashboard only hides what it covers')}
      ${row('hidePanelOnApps', '…and hide this Coach panel too', 'The panel comes back when you close the app')}
      ${row('showSummary', 'Summary line', 'XP/hr, slots to change, food, scrolls — above the current task')}
      ${row('showBankTags', 'Bank-walk times', 'Walk to the nearest bank in the corner of every option icon')}
      ${row('showBadges', 'Numbers on the icons', 'Small step numbers on the icons (only when step circles are off)')}
      <div class="sec">Elsewhere</div>
      ${row('showHud', 'Task timer', 'Current task / walking timer')}
      ${row('followClicks', 'Clicks pick for the plan', 'Choosing another option in the game makes it your pick')}
      <div class="sec">Position</div>
      <div class="ovr" style="cursor:default"><span><b>Step circles offset</b><small>Move them further left if they cover anything (${cfg.sidecarShift || 0}px)</small></span>
        <span style="display:flex;gap:4px"><button class="btn mini" data-ovs="-10">◀ less</button><button class="btn mini" data-ovs="10">more ▶</button></span></div>
      <div class="sec">Bank trips</div>
      <div class="ovr" style="cursor:default"><span><b>Inventory slots</b><small>One bank round trip per full load (${cfg.invSlots || 36}). Slay, Vigor and Discover never bank.</small></span>
        <span style="display:flex;gap:4px"><button class="btn mini" data-inv="-1">−</button><button class="btn mini" data-inv="1">+</button></span></div>`;
  }
  function xpHtml() {
    const skills = lastSkills || {};
    const rows = skillRows(skills);
    const totalActive = sum(sess.active);
    const totalXP = rows.reduce((a, r) => a + r.g, 0), L7 = lkSum(), ex = Object.entries(sess.extra || {}).filter(([, g]) => g >= 1).sort((a, b) => b[1] - a[1]);
    const state = sess.raidingNow ? `<span class="dot" style="background:#bf5af2"></span>Counting (in a raid: ${cap(sess.raid.s)})` : sess.activeNow ? '<span class="dot" style="background:#4fbf7a"></span>Counting (doing a task)' : sess.walkingNow ? '<span class="dot" style="background:#ffb15c"></span>Paused (walking)' : '<span class="dot" style="background:#6e7896"></span>Paused (idle)';
    let html = awayHtml() + `<div class="kpi"><div><div class="v">${totalActive > 60 ? Math.round(stdRate({ active: totalActive, xp: totalXP, lk: L7 })).toLocaleString() : '—'}</div><div class="l">XP/hr while working</div></div>
      <div><div class="v">${k(totalXP)}</div><div class="l">XP this session</div></div>
      <div><div class="v">${dur(totalActive)}</div><div class="l">working (${dur(sess.walkSecs)} walking)</div></div></div>`;
    html += `<div class="m" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><span>${state}</span><button class="btn" id="resetSess">New session</button></div>`;
    if (L7.a > 0) html += `<div class="m" style="margin-bottom:6px"><b style="color:var(--gold)">Lucky tasks</b>: ${k(L7.x)} XP in ${dur(L7.a)}${L7.a > 60 ? ` (${k(L7.x / L7.a * 3600)}/hr)` : ''}. ${totalActive - L7.a > 300 ? 'Left out of the XP/hr rates.' : 'The rates still include them until you have 5 minutes of normal tasks.'}</div>`;
    if (ex.length) html += `<div class="m" style="margin-bottom:6px"><b style="color:var(--l1)">One-time XP</b> (donations, crafting, quests, lamps): ${ex.map(([s2, g]) => `${cap(s2)} ${k(g)}`).join(', ')}. Not in XP/hr.</div>`;
    if (!rows.length) return html + '<div class="msg">No XP counted yet. It only counts XP gained while you\'re doing a task — walking time is left out, so rates show your real working speed.</div>';
    html += '<table><tr><th>Skill</th><th>XP gained</th><th>XP/hr</th><th>Lvl</th><th>Next lvl</th></tr>';
    for (const r of rows) {
      const lv = r.lvl0 && r.lvl > r.lvl0 ? `${r.lvl0}→<b>${r.lvl}</b>` : (r.lvl || '');
      html += `<tr class="${isFocus(r.s) ? 'fz' : ''}"><td>${icon(r.s)}${cap(r.s)}</td><td>${Math.round(r.g).toLocaleString()}</td><td>${r.t > 60 ? Math.round(r.rate).toLocaleString() : '—'}</td><td>${lv}</td><td>${r.eta !== null && r.t > 60 ? dur(r.eta) : '—'}</td></tr>`;
    }
    html += '</table><div class="alt">"Next lvl" = working time to the next level at your current rate. Combat skills use your Slay task time. "New session" saves this one to the Log tab.</div>';
    return html;
  }
  // 1.17: Slay pair — two monsters of the same tier that sit near each other. Suggestions come from the map (closest
  // same-tier pairs by real walking time, that you can fight and aren't 10+ levels under your Slay); pick the two you want and their Slay tasks count extra in the plan.
  function pairSuggest() {
    if (!DATA) return [];
    const sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || null;
    const ms = Object.values(DATA.mob).filter(m => m.name && m.drops && (m.slayReq || 1) <= (sl || 999) && (!sl || sl - (m.slayReq || 1) < 10))
      .map(m => ({ m, nd: P.findNode(WORLD, m.node || m.name) || P.findNode(WORLD, m.name) })).filter(x => x.nd);
    const out = [];
    for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i], b = ms[j], d = Math.hypot(a.nd.x - b.nd.x, a.nd.y - b.nd.y);
      if (a.m.name.split(' ')[0] !== b.m.name.split(' ')[0] || d > 2500) continue;   // same tier (e.g. Savage + Savage), close on the map
      out.push({ a: a.m, b: b.m, d, secs: lastTravel ? lastTravel.T(a.nd, b.nd) : null });
    }
    return out.sort((x, y) => (x.secs ?? x.d) - (y.secs ?? y.d)).slice(0, 6);
  }
  function pairHtml() {
    if (!DATA) return '';
    const pr = cfg.slayPair || [], all = Object.values(DATA.mob).filter(m => m.name && m.drops).sort((a, b) => (a.slayReq || 0) - (b.slayReq || 0) || a.name.localeCompare(b.name));
    const sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || null;
    const sel = (id, v) => `<select id="${id}" style="max-width:150px"><option value="">—</option>${all.map(m => `<option value="${esc(m.name.toLowerCase())}" ${m.name.toLowerCase() === v ? 'selected' : ''}>${esc(m.name)} (Slay ${m.slayReq || 1})${sl && (m.slayReq || 1) > sl ? ' · locked' : ''}</option>`).join('')}</select>`;
    // which monsters your Slay level has unlocked, by tier: green = worth fighting, grey = 10+ levels under you
    let html = `<div class="sec" style="margin-top:0">Your Slay level: ${sl || '—'}</div>`;
    if (!sl) html += '<div class="m" style="margin-bottom:6px">Waiting to read your Slay level from the game\'s skill list.</div>';
    else {
      const tiers = [...new Set(all.map(m => m.name.split(' ')[0]))];
      tiers.forEach(t => {
        const ms = all.filter(m => m.name.split(' ')[0] === t && (m.slayReq || 1) <= sl); if (!ms.length) return;
        html += `<div class="m" style="margin-bottom:3px"><b style="color:var(--l1)">${esc(t)}</b> ${ms.map(m => { const old = sl - (m.slayReq || 1) >= 10; return `<span style="color:${old ? 'var(--l3)' : 'var(--green)'}" title="${esc(`Needs Slay ${m.slayReq || 1}${old ? ' — 10+ levels under you, not worth it' : ''}`)}">${esc(m.name.replace(/^\w+ /, ''))} ${m.slayReq || 1}</span>`; }).join(' · ')}</div>`;
      });
      const next = all.filter(m => (m.slayReq || 1) > sl).sort((a, b) => a.slayReq - b.slayReq).slice(0, 5);
      if (next.length) html += `<div class="m" style="margin:4px 0 2px"><b style="color:var(--l1)">Next unlocks</b> ${next.map(m => `${esc(m.name)} at ${m.slayReq} <span style="color:var(--l3)">(${m.slayReq - sl} to go)</span>`).join(' · ')}</div>`;
      html += '<div class="alt" style="margin:2px 0 0">Green = unlocked and worth fighting · grey = 10+ levels under your Slay.</div>';
    }
    html += `<div class="sec">Slay pair</div>
      <div class="m" style="margin-bottom:6px">Two monsters that sit next to each other. Their Slay tasks count <b style="color:var(--l1)">+${cfg.pairBoost || 0}%</b> in the plan (extra drop chance and more items), get a green <span class="tag pair">Pair</span> tag on the Plan tab and a green dot on the queue box.</div>
      <div class="row" style="flex-wrap:wrap;margin-bottom:6px">${sel('pairA', pr[0] || '')}<span class="m">+</span>${sel('pairB', pr[1] || '')}<span class="m">worth +</span><input id="pairPct" type="number" min="0" max="200" step="5" value="${cfg.pairBoost || 0}" style="width:46px"><span class="m">%</span><button class="btn" id="pairSave">Save</button>${pr.length ? '<button class="btn" id="pairClear">Clear</button>' : ''}</div>`;
    const sg = pairSuggest();
    if (sg.length) html += '<div class="m" style="margin:2px 0 3px"><b style="color:var(--l1)">Closest pairs you can fight</b> (same tier, by real walking time)</div>' + sg.map(x => `<div class="m" style="display:flex;align-items:center;gap:6px;margin-bottom:2px"><span style="flex:1">${esc(x.a.name)} + ${esc(x.b.name)} <span style="color:var(--l3)">· ${x.secs !== null ? mmss(x.secs) + ' walk apart' : Math.round(x.d) + 'px apart'}</span></span><button class="btn mini" data-pairuse="${esc(x.a.name.toLowerCase() + '|' + x.b.name.toLowerCase())}">Use</button></div>`).join('');
    return html;
  }
  // 2.5: the two attack types a monster defends worst against (its lowest defence numbers)
  function weakTo(nm) { const m = DATA && DATA.mob[String(nm || '').toLowerCase()]; return m && m.def ? Object.entries(m.def).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([s2, d]) => ({ s: s2, d })) : []; }
  const weakTxt = nm => { const w = weakTo(nm), mine = wornStyle(); return w.map(x => `<b style="color:${x.s === mine ? 'var(--green)' : 'var(--l1)'}" title="${cap(x.s)} defence ${x.d}">${x.s}</b>`).join(' or '); };
  function weakHtml() {
    const sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1, ms = Object.values(DATA.mob).filter(m => m.name && m.def && m.slayReq).sort((a, b) => b.slayReq - a.slayReq), mine = wornStyle();
    const row = m => `<tr${m.slayReq > sl ? ' style="opacity:.55"' : ''}><td>${esc(m.name)}</td><td style="text-align:left">${weakTxt(m.name)}</td><td>${m.slayReq}</td></tr>`, head = '<tr><th>Monster</th><th style="text-align:left">Weak to</th><th>Slay</th></tr>';
    const near = ms.filter(m => m.slayReq > sl - 10 && m.slayReq <= sl + 9), rest = ms.filter(m => !near.includes(m));
    return `<div class="sec">What each monster is weak to</div><table>${head}${near.map(row).join('')}</table><details class="more"><summary>All monsters</summary><table>${head}${rest.map(row).join('')}</table></details><div class="alt">The two attack types it defends worst against, weakest first.${mine ? ` Green = what you're using now (${mine}).` : ''}</div>`;
  }
  function mobsHtml() {
    const rows = Object.values(mobStats).filter(m => allKills(m) > 0).flatMap(m => [m.kills > 0 ? m : null, m.lk && m.lk.kills > 0 ? { ...m.lk, name: m.name + ' (lucky)' } : null]).filter(Boolean).sort((a, b) => b.kills - a.kills);
    let html = pairHtml() + (DATA ? weakHtml() : '') + '<div class="sec">Your fights</div><div class="m" style="margin-bottom:6px">XP per monster, measured from your own fights (only while fighting — walking is left out). Kept across sessions; the planner uses these numbers once a monster has 10+ kills. Lucky kills are kept on their own line.</div>';
    if (!rows.length) return html + '<div class="msg">No kills tracked yet — do a Slay task and they\'ll show up here.</div>' + foodHtml();
    html += '<table><tr><th>Monster</th><th>Kills</th><th>Slay/kill</th><th>XP/kill</th><th>Sec/kill</th><th>XP/hr</th></tr>';
    for (const m of rows) {
      const xpk = (m.slay + m.combat) / m.kills;
      html += `<tr><td>${esc(m.name)}</td><td>${m.kills}</td><td>${(m.slay / m.kills).toFixed(1)}</td><td>${xpk.toFixed(1)}</td><td>${m.kills ? (m.secs / m.kills).toFixed(1) : '—'}</td><td>${m.secs > 60 ? k((m.slay + m.combat) / m.secs * 3600) : '—'}</td></tr>`;
    }
    return html + '</table>' + foodHtml() + '<div style="margin-top:8px;text-align:right"><button class="btn" id="resetMobs">Reset monster stats</button></div>';
  }
  // expected extra kills until every item in ps (1-in-N chances as p) has dropped at least once
  function killsToFinish(ps) {
    if (!ps.length) return 0;
    // E = sum over n of P(not all collected after n kills); steps grow 1% at a time so rare items stay cheap to compute
    const f = n => 1 - ps.reduce((a, p) => a * (1 - Math.pow(1 - p, n)), 1);
    let E = 0, n = 0;
    while (n < 1e8) {
      const h = Math.max(1, Math.floor(n * 0.01)), t0 = f(n), t1 = f(n + h);
      E += (t0 + t1) / 2 * h; n += h;
      if (t1 < 1e-5) break;
    }
    return E;
  }
  function luckOf(m) { // rolls = the game's own "loot rolls" count for this monster
    const rolls = colRolls[m.name.toLowerCase()] || allKills(mobStats[m.name.toLowerCase()]);
    const miss = m.drops.filter(d => !col[d.key]);
    return { rolls, miss: miss.map(d => ({ d, x: rolls * d.p, pHad: 1 - Math.pow(1 - d.p, rolls) })) };
  }
  function dropsHtml() {
    const tiers = ['Feeble', 'Dire', 'Savage', 'Fell', 'Ancient', 'Chaos'];
    const all = Object.values(DATA.mob).filter(m => m.drops && m.drops.length && m.name);
    const ownedAll = all.reduce((a, m) => a + m.drops.filter(d => col[d.key]).length, 0), totalAll = all.reduce((a, m) => a + m.drops.length, 0);
    let html = `<div class="kpi"><div><div class="v">${ownedAll}/${totalAll}</div><div class="l">unique monster drops collected</div></div></div>
      <div class="m" style="margin-bottom:6px">Only each monster's unique drops are listed (shared drops like Feeble Gem and common material stacks are left out). Tick the drops you own (click an item). It also checks items off by itself when your own "received a rare drop" message shows in chat, and syncs whenever you open the game's Collection log. Missing drops make that monster's Slay tasks worth more in the plan.</div>`;
    // luck summary: items you're furthest past the odds on
    const dry = [];
    all.forEach(m => { const L = luckOf(m); if (L.rolls) L.miss.forEach(x => { if (x.x >= 1) dry.push({ m, ...x, rolls: L.rolls }); }); });
    dry.sort((a, b) => b.x - a.x);
    if (dry.length) html += `<div class="logc"><b>Driest drops</b>${dry.slice(0, 3).map(x => `<div class="m">${esc(x.d.name)} from ${esc(x.m.name)}: ${x.rolls.toLocaleString()} rolls at 1/${x.d.one.toLocaleString()} = <b style="color:#ffb15c">${x.x.toFixed(1)}× the odds</b> (${Math.round(x.pHad * 100)}% of players would have it by now)</div>`).join('')}</div>`;
    const mism = all.filter(m => { const c = colCounts[m.name.toLowerCase()]; return c && Number(c.split('/')[0]) !== m.allDrops.filter(d => col[d.key]).length; });
    if (mism.length) html += `<div class="status todo" style="font-weight:500">Doesn't match the game: ${mism.slice(0, 5).map(m => `${esc(m.name)} (game ${colCounts[m.name.toLowerCase()]}, list ${m.allDrops.filter(d => col[d.key]).length}/${m.allDrops.length})`).join(', ')}. Open the game's Collection log to sync, or fix it below.</div>`;
    html += `<div style="margin-bottom:6px"><button class="btn" id="colMissing">${cfg.dropsMissing ? 'Showing: missing only' : 'Showing: all items'}</button></div>`;
    for (const tier of tiers) {
      const ms = all.filter(m => m.name.split(' ')[0] === tier).sort((a, b) => a.slayReq - b.slayReq);
      if (!ms.length) continue;
      const own = ms.reduce((a, m) => a + m.drops.filter(d => col[d.key]).length, 0), tot = ms.reduce((a, m) => a + m.drops.length, 0);
      const open = cfg.dropsTier === tier;
      html += `<div class="logc" style="cursor:pointer" data-coltier="${tier}"><b>${open ? '▾' : '▸'} ${tier}</b> <span class="m">${own}/${tot}</span></div>`;
      if (!open) continue;
      for (const m of ms) {
        const have = m.drops.filter(d => col[d.key]).length, gc = colCounts[m.name.toLowerCase()];
        const mo = cfg.dropsMob === m.name;
        html += `<div style="margin:0 0 4px 8px"><div style="cursor:pointer" data-colmob="${esc(m.name)}"><b>${mo ? '▾' : '▸'} ${esc(m.name)}</b> <span class="m">${have}/${m.drops.length}${gc && Number(gc.split('/')[0]) !== m.allDrops.filter(d => col[d.key]).length ? ` · game log out of sync (${gc})` : ''}${have === m.drops.length ? ' ✓' : ''}</span></div>`;
        if (mo) {
          const L = luckOf(m);
          if (L.miss.length) {
            const left = killsToFinish(L.miss.map(x => x.d.p)), r = mobRates(m.name);
            html += `<div class="m" style="margin:2px 0">${L.rolls ? L.rolls.toLocaleString() + ' loot rolls so far · ' : ''}to finish this log: ~${Math.round(left).toLocaleString()} more kills (~${dur(left * r.secPerKill)} of fighting${r.measured ? '' : ', estimated'})</div>`;
          }
          html += '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 6px">';
          for (const d of m.drops) {
            if (cfg.dropsMissing && col[d.key]) continue;
            const on = !!col[d.key];
            const lk = !on && L.rolls ? ` · ${(L.rolls * d.p).toFixed(1)}× odds` : '';
            const src = colSrc[d.sk], sh = d.shared > 1 ? ` · shared by ${d.shared} monsters${on && src ? ', yours came from ' + src.mob : on ? ', source unknown' : ''}` : '';
            html += `<button class="btn" data-colkey="${esc(d.key)}" title="1/${d.one} per kill${lk}${esc(sh)} — click to ${on ? 'untick' : 'tick'}" style="display:flex;align-items:center;gap:4px;${on ? 'border-color:#4fbf7a;color:#7fe0a0' : ''}"><img src="/assets/icons/items/${esc(d.id)}.png" alt="" style="width:16px;height:16px;image-rendering:pixelated">${on ? '✓ ' : ''}${esc(d.name)}${d.qty > 1 ? ' ×' + d.qty : ''}${d.shared > 1 ? ` <span class="tag" style="background:#203f5e;color:#8fd0ff" title="Shared drop: any of ${d.shared} monsters can drop it; owning it ticks it everywhere">shared${on && src ? ' · ' + esc(src.mob.replace(/^\w+ /, '')) : ''}</span>` : ''} <span class="m">1/${d.one}${lk ? `<span style="color:${L.rolls * d.p >= 1 ? '#ffb15c' : '#9aa3bf'}">${lk}</span>` : ''}</span></button>`;
          }
          html += '</div>';
        }
        html += '</div>';
      }
    }
    html += `<div class="sec">Share / back up</div>
      <div class="m">Export copies your list as plain text ("Monster: item, item"). A friend can paste theirs and press Import — everyone else's Coach starts blank.</div>
      <textarea id="colText" style="width:100%;box-sizing:border-box;height:70px;margin:6px 0;background:#0f1424;color:var(--l1);border:1px solid #3a4670;border-radius:4px;font:11px system-ui" placeholder="Feeble Goblin: Copper Dagger, Raw Perch x50"></textarea>
      <div style="display:flex;gap:6px"><button class="btn" id="colExport">Export (copy)</button><button class="btn" id="colImport">Import</button><span style="flex:1"></span><button class="btn" id="colClear">Clear all</button></div>`;
    return html;
  }
  function bankHtml() {
    const items = bank.items || {}, ids = Object.keys(items);
    if (!ids.length) return '<div class="msg">No bank read yet. Open your bank in the game once — after that it keeps itself up to date while the game is open.</div>';
    const name = id => DATA.itemName[id] || DATA.prettify(id);
    const ago = Math.round((Date.now() - bank.t) / 60000);
    let html = `<div class="kpi"><div><div class="v">${ids.filter(i => items[i] > 0).length}</div><div class="l">item types in bank</div></div>
      <div><div class="v">${k(items.gold || 0)}</div><div class="l">gold</div></div></div>
      <div class="m" style="margin-bottom:6px">Last read ${ago < 1 ? 'just now' : ago + ' min ago'}.${bank.unknownQty ? ` Couldn't read the count for ${bank.unknownQty} item${bank.unknownQty > 1 ? 's' : ''} (shown as 1).` : ''}</div>`;
    // what your bank can feed: processing tasks at your level
    const lv = lastSkills || {};
    const ready = [];
    for (const proc of Object.keys(PAIR)) {
      for (const a of (DATA.act[proc] && DATA.act[proc].list) || []) {
        const have = a.input ? items[a.input] || 0 : 0;
        const L = (lv[proc] && lv[proc].lvl) || 0;
        if (have > 0 && L >= a.req) ready.push({ proc, a, have, xp: have * a.xp });
      }
    }
    ready.sort((x, y) => y.xp - x.xp);
    html += '<div class="sec">Your bank can feed</div>';
    if (!ready.length) html += '<div class="m">No processing materials at your level right now.</div>';
    else {
      html += '<table><tr><th>Task</th><th>Have</th><th>XP if all used</th></tr>';
      ready.slice(0, 10).forEach(r => { html += `<tr class="${isFocus(r.proc) ? 'fz' : ''}"><td>${icon(r.proc)}${esc(r.a.name)}</td><td>${r.have.toLocaleString()} ${esc(name(r.a.input))}</td><td>${k(r.xp)}</td></tr>`; });
      html += '</table><div class="alt">When one of these shows up in your queue, the plan already knows whether you have enough materials.</div>';
    }
    // gear check: best gear in your bank per slot vs what you're wearing
    html += gearAdviceHtml(items, name) + gearHtml(items, name);
    // changes this session
    const st = bank.start && bank.start.items;
    if (st) {
      const ch = [...new Set([...ids, ...Object.keys(st)])].map(id => ({ id, d: (items[id] || 0) - (st[id] || 0) })).filter(x => x.d !== 0).sort((a, b) => b.d - a.d);
      html += '<div class="sec">Changes this session</div>';
      html += ch.length ? '<div style="display:flex;flex-wrap:wrap;gap:4px">' + ch.slice(0, 24).map(x => `<span class="tag" style="background:${x.d > 0 ? '#1d3a28;color:#7fe0a0' : '#3a1d1d;color:#ff9a9a'}">${x.d > 0 ? '+' : ''}${x.d.toLocaleString()} ${esc(name(x.id))}</span>`).join('') + '</div>' : '<div class="m">Nothing yet.</div>';
    }
    // search
    html += `<div class="sec">Find an item</div><input id="bankQ" placeholder="type to search…" value="${esc(cfg.bankQ || '')}" style="width:100%;box-sizing:border-box;background:#0f1424;color:var(--l1);border:1px solid #3a4670;border-radius:4px;padding:3px 6px">`;
    const qq = (cfg.bankQ || '').toLowerCase();
    if (qq) {
      const hits = ids.filter(id => name(id).toLowerCase().includes(qq)).sort((a, b) => items[b] - items[a]).slice(0, 30);
      html += '<div style="margin-top:6px">' + (hits.length ? hits.map(id => `<div class="m"><img src="/assets/icons/items/${esc(id)}.png" alt="" style="width:16px;height:16px;vertical-align:-3px;image-rendering:pixelated"> ${esc(name(id))}: <b style="color:var(--l1)">${items[id].toLocaleString()}</b></div>`).join('') : '<div class="m">Not in your bank.</div>') + '</div>';
    }
    return html;
  }
  function gearAdviceHtml(items, name) {
    const A = gearAdvice(items), G = DATA.gear || {};
    const nm = id => `<img src="/assets/icons/items/${esc(id)}.png" alt="" style="width:16px;height:16px;vertical-align:-3px;image-rendering:pixelated"> ${esc(name(id))} <span style="color:var(--l3)">${G[id].lab}</span>`;
    const vs = id => { const c = A.cur[G[id].slot]; return c ? ` <span class="m">instead of ${esc(name(c))} (${G[c].lab})</span>` : ' <span class="m">— nothing there yet</span>'; };
    let html = `<div class="sec">Gear advisor${A.wornFam ? ` · ${A.wornFam}` : ''}</div>`;
    if (!A.known) html += '<div class="m" style="margin-bottom:4px">Open your equipment screen once so this compares with what you\'re wearing (for now it compares with the best gear in your bank).</div>';
    const plus = id => { const g = G[id], c = G[A.cur[g.slot]], fam = (MELEE.includes(A.st) ? 'melee' : A.st) + '_s', d = k2 => g.st[k2] - (c ? c.st[k2] : 0), n = v => (v > 0 ? '+' : '') + v; return ` <span class="m">(${n(d(A.st))} ${A.st} attack, ${n(d(fam))} strength)</span>`; };
    const block = (title, list, fn) => (list.length ? `<div class="m" style="margin:6px 0 2px"><b style="color:var(--l1)">${title}</b></div>` + list.slice(0, 4).map(fn).join('') : '');
    html += block('Wear now (in your bank)', A.wear, id => `<div class="m">⬆ ${cap(G[id].slot)}: ${nm(id)}${vs(id)}${plus(id)}</div>`);
    html += block('Make now (you have the materials and level)', A.make, x => `<div class="m">${icon(x.R.s)} ${cap(G[x.id].slot)}: ${nm(x.id)}${vs(x.id)}${plus(x.id)}</div>`);
    html += block('One material short', A.almost, x => `<div class="m">${icon(x.R.s)} ${nm(x.id)} — need ${x.miss.qty.toLocaleString()} ${esc(name(x.miss.id))}, have ${x.have.toLocaleString()}</div>`);
    html += block('Worth hunting (monster drops)', A.hunt, x => `<div class="m">${cap(G[x.id].slot)}: ${nm(x.id)} from ${esc(x.m.name)} (1/${x.d.one.toLocaleString()}${x.m.slayReq ? ` · Slay ${x.m.slayReq}` : ''})${plus(x.id)}</div>`);
    if (!A.wear.length && !A.make.length && !A.almost.length && !A.hunt.length) html += '<div class="m">✓ Nothing better to wear, make or hunt right now.</div>';
    else html += `<div class="alt">Compared for ${A.wornFam || 'your'} damage: attack and strength in the style of the weapon you're wearing. Arrows and missiles never count for melee. Wearing gear may need combat levels the Coach can't check.</div>`;
    return html;
  }
  // 2.5: the best set you own for each style, so you can switch to what a monster is weak to
  function gearHtml(items, name) {
    const order = ['mainhand', 'offhand', 'ammo', 'neck', 'cape', 'ring1', 'ring2', 'hands', 'head', 'body', 'legs', 'belt'], G = DATA.gear || {};
    const rows = [...MELEE, 'range', 'magic'].map(st => { const b = bestSet(items, st); if (!b.mainhand) return ''; return `<div class="tip"><div><b>${cap(st)}</b> <span class="m">${esc(name(b.mainhand.id))} ${G[b.mainhand.id].lab}</span><div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:3px">${order.filter(k2 => b[k2]).map(k2 => `<img src="/assets/icons/items/${esc(b[k2].id)}.png" title="${esc(cap(k2) + ': ' + name(b[k2].id) + ' ' + G[b[k2].id].lab)}" alt="${esc(name(b[k2].id))}" style="width:22px;height:22px;image-rendering:pixelated">`).join('')}</div></div></div>`; }).filter(Boolean);
    return rows.length ? '<div class="sec">Best set you own, by style</div>' + rows.join('') + '<div class="alt">Hover an item for its name.</div>' : '';
  }
  // "Copy page info": a short read-only summary of how the game lays out its item icons, so Claude can fix
  // readers (bank, gear, food) without anyone poking at the game. No names, chat or account details.
  function pageInfo() {
    const path = el => { const out = []; for (let a = el, i = 0; a && a !== document.body && i < 5; a = a.parentElement, i++) out.unshift(a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') + ([...a.classList].slice(0, 3).map(c => '.' + c).join('')) + (a.dataset.slot ? `[slot=${a.dataset.slot}]` : '')); return out.join(' > '); };
    const groups = new Map();
    for (const { id, slot } of itemSlots()) {
      const key = path(slot.parentElement || slot).replace(/\.slot-[a-z]+/gi, '');
      const g = groups.get(key) || { where: key, n: 0, sample: [] };
      g.n++; if (g.sample.length < 4) g.sample.push(`${id}=${itemQty(slot)}${DATA && DATA.food && DATA.food[id] ? ' (' + DATA.food[id].kind + ')' : ''}${DATA && DATA.gear && DATA.gear[id] ? ' (gear)' : ''}`);
      groups.set(key, g);
    }
    const firstTip = document.querySelector('[data-item-id] [class*="tooltip"]');
    const hints = [...document.querySelectorAll('[class*="equip" i],[class*="food" i],[class*="supply" i],[class*="consum" i],[class*="inventory" i],[class*="bank" i]')].filter(e => !host.contains(e)).slice(0, 12).map(e => path(e) + ` (${e.querySelectorAll('[data-item-id]').length} items)`);
    const colRows = [];
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let tn;
    while ((tn = tw.nextNode()) && colRows.length < 3) {
      if (!/loot rolls/.test(tn.nodeValue) || host.contains(tn.parentElement)) continue;
      let head = tn.parentElement; for (let i = 0; i < 3 && head && !/\d+\s*\/\s*\d+/.test(head.textContent); i++) head = head.parentElement;
      const row = head && head.parentElement;
      const imgs = row ? [...row.querySelectorAll('img')] : [];
      colRows.push({ where: head ? path(head) : null, text: head ? txt(head).slice(0, 80) : null, icons: imgs.length,
        iconSample: imgs.slice(0, 3).map(im => ({ cls: String(im.className || '') + ' | ' + String((im.parentElement && im.parentElement.className) || ''), op: getComputedStyle(im).opacity, f: getComputedStyle(im).filter })) });
    }
    return JSON.stringify({ v: chrome.runtime.getManifest().version, collection: colRows, bankBox: bankBox ? path(bankBox) : null, bankItems: Object.keys(bank.items || {}).length, worn: bank.equipped || {}, foodSeen: sess.foodQty || {},
      groups: [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 15), tooltipSample: firstTip ? txt(firstTip).slice(0, 120) : null, hints }, null, 1).slice(0, 8000);
  }
  function backupHtml() {
    return `<div class="sec">Backup</div>
      <div class="m">Everything is saved in Chrome on this computer and carries over between play sessions automatically. Download a backup file to move it to another computer or keep it safe.</div>
      <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn" id="bkDown">Download backup</button><button class="btn" id="bkMerge" title="Adds another computer's kills, food, sessions, measured tasks, offers, collection and quests to this one. Safe to repeat: nothing is counted twice.">Merge backup…</button><button class="btn" id="bkUp" title="Replaces everything on this computer with the file">Restore from file…</button></div>
      <div class="m" style="margin-top:4px"><b>Two computers:</b> on the other computer press Download backup, then here press <b>Merge backup…</b> and pick that file. It adds its kills, sessions and measurements to this one (merging again later only adds what's new). Restore replaces everything instead.${Object.keys(peers).length ? ` Merged so far from ${Object.keys(peers).length} other computer${Object.keys(peers).length > 1 ? 's' : ''} (last ${new Date(Math.max(...Object.values(peers).map(p => p.t || 0))).toLocaleString()}).` : ''}</div>
      <div class="sec">Chrome sync</div>
      <div class="m">${cloudOn() ? 'Not needed: your devices share through the cloud (Stats › Sync).' : cfg.syncOn === false ? 'Off.' : syncState.ok === false ? `Not working: ${esc(syncState.err || 'Chrome sync is not available')}. Sign in to Chrome and turn on sync (it may be blocked on a work computer).` : syncState.ok ? `On. Settings, focus skills, collection ticks and finished quests are shared with your other computers signed into this Chrome profile.${syncState.t ? ' Last sync ' + new Date(syncState.t).toLocaleTimeString() + '.' : ''}` : 'Starting…'}</div>
      <div style="display:flex;gap:6px;margin-top:6px"><button class="btn" id="syncNow">Sync now</button><button class="btn" id="syncTog">${cfg.syncOn === false ? 'Turn sync on' : 'Turn sync off'}</button></div>
      <div class="sec">Something not reading right?</div>
      <div class="m">Copies a short description of how the game page is laid out (item icons and where they sit, no chat or account info) so it can be fixed.</div>
      <div style="margin-top:6px"><button class="btn" id="pgInfo">Copy page info</button></div>
      <textarea id="pgText" readonly style="display:none;width:100%;box-sizing:border-box;height:80px;margin-top:6px;background:#0f1424;color:var(--l1);border:1px solid #3a4670;border-radius:4px;font:10px monospace"></textarea>`;
  }
  // bar chart of working XP/hr per session (oldest left); colour changes when your Slay weight / focus changed
  function historyChart(now) {
    const pts = [...log].reverse().concat([{ ...now, snap: snapKey(), cur: true }]).filter(e => e.active > 300).slice(-24);
    if (pts.length < 2) return '<div class="m" style="margin-bottom:6px">A chart of your XP/hr per session shows here once you have two sessions with 5+ minutes of work.</div>';
    const vals = pts.map(stdRate), max = Math.max(...vals) * 1.1 || 1;
    const W = 340, H = 90, bw = W / pts.length;
    const pal = ['#f2c75c', '#8fd0ff', '#c8a6ff', '#7fe0a0'], snaps = [];
    pts.forEach(e => { const s2 = e.snap || 'earlier settings'; if (!snaps.includes(s2)) snaps.push(s2); });
    const bars = pts.map((e, i) => {
      const h = Math.max(2, vals[i] / max * (H - 14)), c = pal[snaps.indexOf(e.snap || 'earlier settings') % pal.length];
      return `<rect x="${(i * bw + 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${Math.max(2, bw - 4).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${c}" opacity="${e.cur ? 1 : 0.8}"><title>${new Date(e.start).toLocaleDateString([], { month: 'short', day: 'numeric' })}${e.cur ? ' (now)' : ''}: ${Math.round(vals[i]).toLocaleString()} XP/hr over ${dur(e.active)} working · ${esc(e.snap || 'earlier settings')}</title></rect>`;
    }).join('');
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length, ay = H - avg / max * (H - 14);
    return `<div class="sec" style="margin-top:0">XP/hr per session</div>
      <svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;background:#1b2238;border-radius:6px">${bars}
        <line x1="0" x2="${W}" y1="${ay.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="#e8e2cc" stroke-dasharray="3 3" opacity=".5"/>
        <text x="4" y="11" fill="#9aa3bf" font-size="10">best ${k(Math.max(...vals))}/hr · avg ${k(avg)}/hr (dashed)</text></svg>
      <div class="m" style="margin:3px 0 8px">${snaps.map((s2, i) => `<span style="color:${pal[i % pal.length]}">■</span> ${esc(s2)}`).join(' &nbsp; ')}</div>`;
  }
  function logHtml() {
    const d = t => new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    const entry = (e, title) => {
      const lv = e.levels.length ? e.levels.map(l => `${icon(l.s)}${cap(l.s)} ${l.from}→${l.to}`).join(' · ') : 'no level-ups';
      return `<div class="logc"><div class="t">${title}</div>
        <div class="m">On the game ${dur(e.active + e.walking + e.idle)} · working ${dur(e.active)} · walking ${dur(e.walking)} · idle ${dur(e.idle)}</div>
        <div class="m">${k(e.xp)} XP${e.active > 60 ? ` · ${k(stdRate(e))} XP/hr working${e.lk && e.lk.a > 0 && e.active - e.lk.a > 300 ? ' (lucky left out)' : ''}` : ''}${e.ex ? ` · +${k(e.ex)} one-time XP` : ''}${e.away ? ` · +${k(e.away)} XP while away` : ''}</div>
        <div class="m">Levels: ${lv}</div>
        ${e.cred && (e.cred.e || e.cred.s) ? `<div class="m">Reroll credits: +${e.cred.e} earned, −${e.cred.s} spent</div>` : ''}
        ${e.top && e.top.length ? `<div class="m">Most XP: ${e.top.map(t => `${cap(t.s)} ${k(t.g)}`).join(', ')}</div>` : ''}</div>`;
    };
    const now = { start: sess.started, end: Date.now(), active: sum(sess.active), walking: sess.walkSecs, idle: sess.idleSecs, xp: sum(sess.gained), lk: lkSum(), ex: sum(sess.extra || {}), away: sess.away ? sum(sess.away.xp) : 0,
      levels: Object.entries(sess.lvlNow).filter(([s, l]) => sess.lvl0[s] && l > sess.lvl0[s]).map(([s, l]) => ({ s, from: sess.lvl0[s], to: l })),
      top: Object.entries(sess.gained).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([s, g]) => ({ s, g })) };
    let html = historyChart(now) + entry(now, `Current session · since ${d(sess.started)}`);
    if (!log.length) html += '<div class="m">Past sessions appear here. A new session starts automatically after 2 hours away, or when you press "New session" on the XP tab.</div>';
    for (const e of log) html += entry(e, `${d(e.start)} – ${new Date(e.end).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`);
    if (log.length) html += '<div style="text-align:right"><button class="btn" id="clearLog">Clear history</button></div>';
    return html + backupHtml();
  }
  // ---------- goals ----------
  function checkGoals(skills) {
    let ch = false;
    for (const g of cfg.goals) {
      const v = skills[g.s]; if (!v) continue;
      if (g.x0 === undefined && v.xp !== null && warmTicks > 3) { g.x0 = v.xp; ch = true; }
      if (!g.done && v.lvl >= g.lvl && warmTicks > 3) { g.done = Date.now(); ch = true; alertOnce('goal|' + g.s + '|' + g.lvl, 'Goal reached', `${cap(g.s)} ${g.lvl}! Set a new goal on the Goals tab.`); }
    }
    if (ch) store.save();
  }
  function goalRate(s) {
    const row = skillRows(lastSkills || {}).find(r => r.s === s);
    if (row && !row.only && row.t > 120 && row.rate > 0) return { rate: row.rate, src: 'your pace this session' };
    if (s === 'slay') {
      const m = Object.values(mobStats).filter(x => x.kills >= 10 && x.secs > 60).sort((a, b) => b.slay / b.secs - a.slay / a.secs)[0];
      return m ? { rate: m.slay / m.secs * 3600, src: 'your best measured monster' } : null;
    }
    const L = lastSkills && lastSkills[s] && lastSkills[s].lvl; const b = L && bestAct(s, L);
    return b ? { rate: b.rate, src: 'best task at your level, before walking' } : null;
  }
  function fastestFor(s) {
    const out = {};
    if (lastSlots) {
      let best = null;
      lastSlots.forEach(sl => sl.forEach(o => {
        const x = s === 'slay' ? (o.skill === 'kill' ? o.slayXp : 0) : (o.skill === s ? o.xp : 0);
        if (x > 0) { const r = x / o.secs * 3600; if (!best || r > best.r) best = { o, r }; }
      }));
      if (best) out.queue = best;
    }
    const L = lastSkills && lastSkills[s] && lastSkills[s].lvl;
    if (s === 'slay') {
      const m = Object.values(mobStats).filter(x => x.kills >= 10 && x.secs > 60).sort((a, b) => b.slay / b.secs - a.slay / a.secs)[0];
      if (m) out.level = m.name;
    } else if (L) { const b = bestAct(s, L); if (b) out.level = b.a.name.replace(/^(\[[^\]]*\]\s*)+/, ''); }
    return out;
  }
  // =====================================================================================================
  // 1.15 — learning from what actually happens (all read-only: it only watches the queue, skills and bank)
  // =====================================================================================================
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const DAY = 864e5;

  // ---------- 1) predicted vs actual for every finished task ----------
  function trackTask(q, skills) {
    const cur = q.current, p = cur && parseName(cur.name);
    const done = cur ? num(cur.qtyNow || '') : NaN;
    let r = sess.task;
    if (r && (!cur || r.name !== cur.name || (Number.isFinite(done) && done < r.last))) { finishTask(r); r = sess.task = null; }
    if (!cur || !p || !p.verb || !Number.isFinite(done)) return;
    if (!r) r = sess.task = { name: cur.name, s: p.verb === 'kill' ? 'slay' : p.verb, v: p.verb, w: p.what, tier: p.tier, qty: p.qty, lk: cur.lucky ? 1 : 0, t0: Date.now(), p0: done, last: done, act: 0, xp: 0, pu: null, xu: null, xm: 0, sc: 0, cp: recKeys.has(optKey(cur)) ? recKeys.get(optKey(cur)) : null };
    if (!r.pu && lastTravelRaw && DATA) {   // the plain model's prediction (the map is ready from the 2nd look on)
      const po = toPlanOption(cur, skills, lastTravelRaw, true);
      if (po) { r.pu = po.perUnit; r.xu = (po.xp + po.slayXp) / p.qty; r.xm = po.exact ? 1 : 0; r.sc = po.matShort ? 1 : 0; r.tier = po.tier ?? r.tier; }
    }
    if ((sess.lastGap || 0) > 30 || sess.raidingNow) r.bad = 1;   // slept/reloaded, or a raid happened mid-task   // the tab slept or reloaded mid-task: units came in that weren't timed
    if (sess.activeNow) {
      r.act += sess.lastDt || 0;
      const g = sess.tickGain || {};
      r.xp += r.v === 'kill' ? (g.slay || 0) + COMBAT.reduce((a, c) => a + (g[c] || 0), 0) : (g[r.s] || 0);
    }
    r.last = done;
  }
  function finishTask(r) {
    const n = r.last - r.p0;
    if (r.bad || n < 3 || r.act < 45 || !r.pu || !r.xu) return;
    track.tasks.unshift({ t: Date.now(), s: r.s, v: r.v, w: r.w, tier: r.tier, n, act: Math.round(r.act), xp: Math.round(r.xp), pu: +r.pu.toFixed(3), xu: +r.xu.toFixed(2), xm: r.xm, lk: r.lk, sc: r.sc, ...(r.cp === 1 || r.cp === 0 ? { cp: r.cp } : {}), ...(r.sg !== undefined ? { sg: r.sg } : {}), ...(r.ss !== undefined ? { ss: r.ss, sf: r.sf || 0 } : {}) });
    track.tasks = track.tasks.slice(0, 600);
    store.saveTrack(); computeCalib(); cst.dirty = true;
  }
  // correction factors: time and XP, per skill and per skill+tier. Shrunk toward "no change" until there are
  // a few tasks, and capped, so one odd task can't swing the plan.
  function computeCalib() {
    const by = {}, lucky = {}, xm = cfg.exactXp !== false ? 1 : 0;
    for (const r of track.tasks) {
      if (r.v === 'kill' || !r.pu || !r.xu || !r.n) continue;
      if (r.lk) { for (const key of ['*', r.s]) { const b = lucky[key] || (lucky[key] = { t: [], x: [] }); b.t.push(r.act / (r.pu * r.n)); if ((r.xm || 0) === xm) b.x.push(r.xp / (r.xu * r.n)); } continue; }   // 2.7
      for (const key of ['*', r.s, r.s + '|' + r.tier]) {
        const b = by[key] || (by[key] = { n: 0, act: 0, pt: 0, xa: 0, xp: 0, nx: 0 });
        b.n++; b.act += r.act; b.pt += r.pu * r.n;
        if ((r.xm || 0) === xm) { b.xa += r.xp; b.xp += r.xu * r.n; b.nx++; }
      }
    }
    const out = {};
    // 2.7: with few tasks a factor leans toward the wider group (tier -> skill -> all your skilling) instead of toward "no
    // change": tools and bonuses move every skill about the same way, so your overall average is the better guess
    const lean = (key, up) => {
      const b = by[key]; if (!b) return;
      const w = b.n / (b.n + 3), wx = b.nx / (b.nx + 3), rawT = b.act / b.pt, rawX = b.xp > 0 ? b.xa / b.xp : null;
      out[key] = { n: b.n, rawT, rawX, t: clamp(up.t + w * (rawT - up.t), 0.2, 2.5), x: rawX ? clamp(up.x + wx * (rawX - up.x), 0.4, 2.5) : up.x };
    };
    lean('*', { t: 1, x: 1 }); const keys = Object.keys(by).filter(k2 => k2 !== '*');
    for (const k2 of keys.filter(k3 => !k3.includes('|'))) lean(k2, out['*']);
    for (const k2 of keys.filter(k3 => k3.includes('|'))) lean(k2, out[k2.split('|')[0]]);
    calib.skill = out;
    // 2.7: lucky tasks never fail and run about twice as fast, so they get their own factors (the middle value of your lucky
    // tasks: this skill's own from 3 on, else all skills together)
    const mid = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
    calib.lucky = {}; for (const [key, b] of Object.entries(lucky)) if (b.t.length >= 3) calib.lucky[key] = { n: b.t.length, t: clamp(mid(b.t), 0.1, 2.5), x: b.x.length ? clamp(mid(b.x), 0.4, 2.5) : 1 };
    // ---------- 2) walking speed ----------
    const ws = track.walks.slice(0, 120).map(w => w.act / w.raw).filter(x => x > 0.3 && x < 3).sort((a, b) => a - b);
    if (ws.length) {
      const med = ws[Math.floor(ws.length / 2)], w = ws.length / (ws.length + 5);
      calib.walk = { n: ws.length, ratio: med, f: ws.length >= 5 ? 1 / (1 + w * (med - 1)) : 1 };
    } else calib.walk = null;
    calib.sig = JSON.stringify(Object.entries(out).filter(([, v]) => v.n >= 3).map(([k2, v]) => [k2, Math.round(v.t * 40), Math.round(v.x * 40)])) + '|' + Object.values(calib.lucky).map(v => Math.round(v.t * 40) + ',' + Math.round(v.x * 40)).join(';') + '|' + (calib.walk ? Math.round(calib.walk.f * 40) : '');
  }
  function calibFor(s, tier, lucky) {
    if (cfg.useCalib === false) return null;
    if (lucky) { const L = calib.lucky || {}; if (L[s] || L['*']) return L[s] || L['*']; }
    const a = calib.skill[s + '|' + tier]; if (a && a.n >= 3) return a;
    const b = calib.skill[s], all = calib.skill['*']; return b && b.n >= 3 ? b : all && all.n >= 10 ? all : null;
  }
  const walkFactor = () => (cfg.useWalkCalib !== false && calib.walk && calib.walk.n >= 5 ? calib.walk.f : 1);

  // ---------- 4 + 5) materials and food through the whole queue ----------
  const foodOnly = f => Object.entries(f || {}).reduce((a, [id, q]) => a + (DATA && DATA.food[id] && DATA.food[id].kind === 'food' ? q : 0), 0);
  function foodPerKill(mob) {   // cooked food eaten per kill: this monster if measured, else your average over all monsters
    const mk = String(mob).toLowerCase(), st = mobStats[mk], f = food.byMob[mk];
    if (allKills(st) >= 20 && f) return foodOnly(f) / allKills(st);
    let n = 0, kk = 0;
    for (const [m, ff] of Object.entries(food.byMob)) { const s2 = mobStats[m]; if (allKills(s2) >= 5) { n += foodOnly(ff); kk += allKills(s2); } }
    return kk >= 20 ? n / kk : null;
  }
  function buildSim(q, slots, skills, travel) {
    const stock = {}, opts = slots.flat();
    const bankKnown = !!(bank.items && bank.t);
    // the bank (absent = 0), then the game's own "N available" counts on the tasks, which are live
    opts.forEach(o => { for (const m of [o.matIn, o.matOut]) if (m && m.id && bankKnown) stock[m.id] = bank.items[m.id] || 0; });
    opts.forEach(o => { if (o.matIn && o.matHave !== null && o.matHave !== undefined) stock[o.matIn.id] = o.matHave; });
    let foodNow = bankFoodTotal();
    if (foodNow !== null) foodNow += sess.foodLeft || 0;
    // the current task finishes first
    const p = q.current && parseName(q.current.name), done = q.current ? num(q.current.qtyNow || '') : NaN;
    if (p && Number.isFinite(done)) {
      const cur = toPlanOption(q.current, skills, travel), left = Math.max(0, p.qty - done);
      if (cur) {
        if (cur.matIn && cur.matIn.id in stock) stock[cur.matIn.id] = Math.max(0, stock[cur.matIn.id] - left * cur.matIn.per);
        if (cur.matOut && cur.matOut.id in stock) stock[cur.matOut.id] += left;
        if (foodNow !== null && cur.foodUse) foodNow -= cur.foodUse * left / p.qty;
        if (foodNow !== null && cur.foodOut) foodNow += left;
      }
    }
    return { stock: Object.keys(stock).length ? stock : null, food: foodNow };
  }
  function markSim(slots, plan) {
    slots.forEach(sl => sl.forEach(o => { o.simShort = undefined; o.simNote = ''; o.simFed = false; o.simFood = 0; }));
    if (!plan) return;
    const c = plan.chosen, st = plan.pcfg && plan.pcfg.stock;
    c.order.forEach(o => {
      if (o.matIn && st && o.matIn.id in st) {
        const sh = c.short && c.short.get(o);
        if (sh) { o.simShort = sh.have <= 0 ? 'out' : 'short'; o.simNote = `When this runs you'll have ${Math.floor(sh.have).toLocaleString()} of the ${sh.need.toLocaleString()} ${nameOf(o.matIn.id)} it needs — the rest uses scrap (half XP)`; }
        else { o.simShort = null; if (c.fed && c.fed.get(o)) { o.simFed = true; o.simNote = `Uses ${nameOf(o.matIn.id)} gathered earlier in this queue`; } }
      }
      const fo = c.foodOut && c.foodOut.get(o);
      if (fo) o.simFood = fo;
    });
  }

  // ---------- 6) every task the game offers, and what a reroll is likely to give ----------
  function logOffers(q) {
    const keys = new Set(); [q.current, ...q.slots.flat()].forEach(o => { if (o) keys.add(optKey(o)); });
    const prev = prevOfferKeys || new Set(); prevOfferKeys = keys;
    const now = Date.now();
    offers.seen = offers.seen.filter(x => now - x[1] < 6 * 3600e3);
    const seen = new Set(offers.seen.map(x => x[0]));
    let added = 0;
    q.slots.forEach(sl => {
      const lane = sl[0] && sl[0].rerollCost ? (sl[0].rerollCost >= 10 ? 'slay' : 'skill') : null;
      sl.forEach(o => {
        const key = optKey(o); if (prev.has(key) || seen.has(key)) return;   // kept through a reroll, moved, or already logged
        const p = parseName(o.name); if (!p || !p.verb) return;
        offers.list.push({ t: now, v: p.verb, w: p.what, n: p.qty, tr: p.tier, at: o.where, lk: o.lucky ? 1 : 0, q: o.questStep ? 1 : 0, ln: lane });
        offers.seen.push([key, now]); seen.add(key); added++;
      });
    });
    if (added) { offers.list = offers.list.slice(-3000); offers.seen = offers.seen.slice(-500); store.saveOffers(); }
  }
  const offerToOption = (x, travel) => toPlanOption({ name: `${x.tr !== null && x.tr !== undefined ? `[T${x.tr}] ` : ''}${cap(x.v)} ${x.n} ${x.w}`, where: x.at, lucky: !!x.lk }, lastSkills || {}, travel);
  function seeded(str) {   // small deterministic random numbers (mulberry32 seeded from a string)
    let h = 1779033703; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function runRerollEV(slots, planSlots, start, travel, base, pcfg) {
    const job = ++evJob; rerollEV = null;
    const recent = offers.list.slice(-500);
    const pools = { skill: recent.filter(x => x.v !== 'kill'), slay: recent.filter(x => x.v === 'kill') };
    const picks = base.chosen.order, hrs = (base.chosen.work + base.chosen.walk) / 3600;
    const rows = slots.map((s2, i) => ({ s2, i })).filter(({ s2 }) => s2.length > 1 && !s2.some(o => o.lucky || o.quest));
    const res = []; let j = 0, ran = 0;
    const cfgNoKeep = { ...pcfg, keepFlaggedPct: 0 };
    const step = () => {
      if (job !== evJob) return;
      if (j >= rows.length) { rerollEV = { ok: ran > 0, rows: res }; render(); return; }
      const { s2, i } = rows[j++];
      const kept = picks.find(o => s2.includes(o)) || s2[0];
      const lane = (kept.src.rerollCost || 5) >= 10 ? 'slay' : 'skill', pool = pools[lane];
      if (pool.length >= 30) {
        ran++;
        const fixed = planSlots.map((ps, k2) => (k2 === i ? null : [picks.find(o => ps.includes(o)) || ps[0]]));
        const score = sl => { const r = P.plan(fixed.map((f, k2) => (k2 === i ? sl : f)), start, travel, cfgNoKeep); return r ? r.chosen.score : null; };
        const b0 = score(planSlots[i].length === 1 ? planSlots[i] : s2);
        // 1.16: 24 draws from a fixed seed per row, so the ranking (and the reroll shades) don't jump around
        // between re-plans; also counts how often a reroll actually beats what the row has now
        let tot = 0, n = 0, better = 0;
        const rnd = seeded(s2[0].rowSig + '|' + pool.length);
        for (let t = 0; t < 24; t++) {
          const pair = [0, 1].map(() => offerToOption(pool[Math.floor(rnd() * pool.length)], travel)).filter(Boolean);
          if (!pair.length) continue;
          const sc = score([kept, ...pair]); if (sc !== null) { tot += sc; n++; if (b0 !== null && sc > b0 + 1) better++; }
        }
        if (n >= 10 && b0 !== null) {
          const L = lastLive && lastLive[picks.indexOf(kept)];
          res.push({ sig: s2[0].rowSig, pos: L ? L.pos : kept.slotNo, label: s2.map(o => o.label.replace(/^\[[^\]]*\]\s*/, '')).join(' / '), gain: tot / n - b0, pBetter: better / n, hrs, cost: kept.src.rerollCost, ev: true, n, pool: pool.length,
            why: `average of ${n} likely rerolls, drawn from the last ${pool.length} ${lane === 'slay' ? 'Slay' : 'skilling'} options the game offered you` });
        }
      }
      setTimeout(step, 0);
    };
    setTimeout(step, 120);
  }
  // the reroll list the advisor shows: expected-value based once there are enough logged offers, else the old check
  function rerollList() {
    if (rerollEV && rerollEV.ok) return rerollEV.rows.filter(r => r.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 3);
    return Array.isArray(reroll) ? reroll : [];
  }

  // ---------- 9) reroll credits: income, spending, how freely to spend ----------
  function creditBudget() {
    let earned = sess.credEarned || 0, spent = sess.credSpent || 0, hrs = (sum(sess.active) + (sess.walkSecs || 0) + (sess.idleSecs || 0)) / 3600;
    log.filter(e => e.start > Date.now() - 14 * DAY).forEach(e => { earned += (e.cred && e.cred.e) || 0; spent += (e.cred && e.cred.s) || 0; hrs += (e.active + e.walking + e.idle) / 3600; });
    const inc = hrs > 0.25 ? earned / hrs : null, out = hrs > 0.25 ? spent / hrs : null;
    const bal = lastQueue && lastQueue.credits !== undefined ? lastQueue.credits : null;
    const net = inc !== null ? inc - out : null;
    // credits are worth more when you're low and spending faster than you earn, less when you're sitting on a pile
    const mult = bal === null ? 1 : bal < 100 && net !== null && net < 0 ? 1.5 : bal > 600 ? 0.6 : 1;
    return { inc, out, net, hrs, bal, earned, spent, mult, value: cfg.creditValue * mult };
  }

  // ---------- 7) level and unlock timeline ----------
  function rateFor(s) {   // XP per hour of work in this skill
    const row = skillRows(lastSkills || {}).find(r => r.s === s);
    if (row && !row.only && row.t > 300 && row.rate > 0) return { rate: row.rate, src: 'this session' };
    if (s === 'slay') return goalRate('slay');
    const recent = track.tasks.filter(r => r.s === s && !r.lk && r.t > Date.now() - 14 * DAY);
    const a = recent.reduce((x, r) => x + r.act, 0), xx = recent.reduce((y, r) => y + r.xp, 0);
    if (a > 600 && xx > 0) return { rate: xx / a * 3600, src: 'your last 2 weeks' };
    const L = lastSkills && lastSkills[s] && lastSkills[s].lvl, b = L && bestAct(s, L);
    if (b) { const c2 = calibFor(s, b.a.tier); return { rate: b.rate * (c2 ? c2.x / c2.t : 1), src: 'best task at your level' }; }
    return null;
  }
  function timeline() {
    const sk = lastSkills || {}, out = [];
    if (!DATA) return out;
    for (const s of ['slay', ...SKILLS]) {
      const v = sk[s]; if (!v || v.xp === null || !v.lvl) continue;
      const r = rateFor(s);
      const toNext = XP_TABLE[v.lvl + 1] ? XP_TABLE[v.lvl + 1] - v.xp : null;
      let un = null;
      if (s === 'slay') { const m = Object.values(DATA.mob).filter(x => x.name && x.slayReq > v.lvl).sort((a, b) => a.slayReq - b.slayReq)[0]; if (m) un = { req: m.slayReq, name: m.name }; }
      else { const a = ((DATA.act[s] && DATA.act[s].list) || []).filter(x => x.req > v.lvl).sort((x, y) => x.req - y.req)[0]; if (a) un = { req: a.req, name: a.name.replace(/^(\[[^\]]*\]\s*)+/, ''), tier: a.tier }; }
      if (un) { const need = XP_TABLE[un.req] - v.xp; un.xp = need; un.eta = r && r.rate > 0 && need > 0 ? need / r.rate * 3600 : null; }
      out.push({ s, lvl: v.lvl, rate: r, next: toNext !== null && r && r.rate > 0 ? toNext / r.rate * 3600 : null, unlock: un });
    }
    return out.sort((a, b) => ((a.unlock && a.unlock.eta) ?? 1e12) - ((b.unlock && b.unlock.eta) ?? 1e12));
  }
  function timelineHtml() {
    const rows = timeline(); if (!rows.length) return '';
    const nudge = cfg.unlockNudge !== false;
    let html = '<div class="sec">Level timeline</div><table><tr><th>Skill</th><th>Lvl</th><th>Next lvl</th><th>Next unlock</th></tr>';
    rows.forEach(r => {
      const u = r.unlock, soon = u && u.eta !== null && u.eta <= 7200;
      html += `<tr><td>${icon(r.s)}${cap(r.s)}</td><td>${r.lvl}</td><td>${r.next !== null ? dur(r.next) : '—'}</td><td title="${esc(u ? `${u.name} at ${cap(r.s)} ${u.req} — ${u.xp.toLocaleString()} XP to go${r.rate ? ` at ~${k(r.rate.rate)}/hr (${r.rate.src})` : ''}` : 'Everything unlocked')}">${u ? `${u.req} · ${u.eta !== null ? dur(u.eta) : '—'}${soon ? ' <span class="tag" style="background:rgba(48,209,88,.18);color:var(--green)">soon</span>' : ''}` : '✓'}</td></tr>`;
    });
    html += '</table>';
    html += `<label class="ovr" style="margin-top:6px"><input type="checkbox" data-ovk="unlockNudge" ${nudge ? 'checked' : ''}><span><b>Lean toward near unlocks</b><small>Skills within 2 hours of work of a new unlock count 10% more in the plan${nearUnlock.size ? ` (now: ${[...nearUnlock].map(cap).join(', ')})` : ''}</small></span></label>`;
    return html + '<div class="alt">Times are hours of work in that skill at your pace (this session, else your last 2 weeks of finished tasks, else the best task at your level). Hover a row for details.</div>';
  }

  // ---------- 3) the model vs the game's own files ----------
  function dataCheck() {
    const rows = []; let tot = 0, xpOff = 0, reqOff = 0;
    for (const s of SKILLS) for (const a of (DATA.act[s] && DATA.act[s].list) || []) {
      if (typeof a.tier !== 'number' || typeof a.xp !== 'number') continue;
      tot++;
      const cx = TIER_XP[clamp(a.tier, 0, 10)], dx = a.xp / cx - 1, dr = typeof a.req === 'number' && a.req !== tierReq(a.tier);
      if (Math.abs(dx) > 0.05) xpOff++; if (dr) reqOff++;
      if (Math.abs(dx) > 0.05 || dr) rows.push({ s, a, cx, dx, dr });
    }
    let xpt = null;
    if (DATA.xpTable) { let diff = 0, n = 0; DATA.xpTable.forEach((v, L) => { if (typeof v === 'number' && XP_TABLE[L] !== undefined && L > 1) { n++; if (Math.abs(v - XP_TABLE[L]) > Math.max(2, XP_TABLE[L] * 0.001)) diff++; } }); xpt = { n, diff }; }
    const opts = (lastSlots || []).flat().filter(o => o.skill !== 'kill');
    return { tot, xpOff, reqOff, rows: rows.sort((x, y) => Math.abs(y.dx) - Math.abs(x.dx)), xpt, matched: opts.filter(o => o.exact).length, opts: opts.length };
  }

  // ---------- 8) gear: wear, make, hunt ----------
  const styleFam = st => (!st ? null : /range|crossbow|bow/.test(st) ? 'range' : /magic|wand|staff/.test(st) ? 'magic' : 'melee');
  // 2.5: gear is compared for ONE fighting style: attack + 2x strength in that style (strength sets how hard you hit), and a
  // little for defence. Item tiers aren't comparable between kinds (a T8 arrow is no use to an axe; a T5 whetstone is), so
  // ammo that doesn't work with the style never counts.
  const MELEE = ['stab', 'slash', 'crush'];
  const aStyle = x => (!x ? null : MELEE.includes(x) ? x : styleFam(x));
  const wornStyle = () => { const g = DATA && DATA.gear && DATA.gear[(bank.equipped || {}).mainhand]; return g ? aStyle(g.style) : null; };
  function gearVal(g, st) {
    if (!g || !g.st || !st) return -1e9;
    if (g.slot === 'mainhand' && aStyle(g.style) !== st) return -1e9;
    if (g.only && !g.only.includes(st)) return -1e9;
    if (g.need && !g.need.some(x => aStyle(x) === st)) return -1e9;
    const str = g.st[(MELEE.includes(st) ? 'melee' : st) + '_s'], off = g.st[st] + 2 * str;   // max hit in the game = level x (strength + 64) / 640
    if (g.slot === 'ammo' && str <= 0) return -1e9;
    // weapons: per second. 130 = that 64 plus about what the rest of your gear adds, which a faster weapon uses more often
    return g.slot === 'mainhand' ? (off + 260) * 3 / g.speed : off + g.st.def / 1000;   // defence only breaks ties
  }
  // the best thing you have (worn or banked) in every slot for a style
  function bestSet(items, st) {
    const G = DATA.gear || {}, out = {};
    for (const id of new Set([...Object.values(bank.equipped || {}), ...Object.keys(items).filter(i => items[i] > 0)])) {
      const g = G[id]; if (!g || g.slot === 'special') continue; const v = gearVal(g, st); if (v < -1e8) continue;
      if (!out[g.slot] || v > out[g.slot].v) out[g.slot] = { id, v };
    }
    if (out.mainhand && G[out.mainhand.id].two) delete out.offhand;
    return out;
  }
  function gearAdvice(items) {
    const G = DATA.gear || {}, eq = bank.equipped || {}, known = !!bank.eqKnown || Object.keys(eq).length >= 2, lv = lastSkills || {};
    const banked = Object.keys(items).filter(id => G[id] && items[id] > 0);
    const cur = {}; if (known) for (const [slot, id] of Object.entries(eq)) if (G[id]) cur[slot] = id;
    const wp = cur.mainhand || banked.filter(id => G[id].slot === 'mainhand').sort((a, b) => G[b].tier - G[a].tier || G[b].score - G[a].score)[0];
    const st = wp ? aStyle(G[wp].style) : null, wornFam = st;
    if (!st) return { known, cur, wear: [], make: [], almost: [], hunt: [], wornFam: null };
    const own = {}; for (const [slot, x] of Object.entries(bestSet(items, st))) own[slot] = x.id;
    if (!known) { Object.assign(cur, own); }
    // id beats ref (what you wear, or the best you have) for this style
    const beats = (id, ref) => {
      const g = G[id], r = ref && G[ref], v = gearVal(g, st); if (!g || v < -1e8 || id === ref) return false;
      if (g.slot === 'special' && (!r || r.sp !== g.sp)) return false;              // different specials do different things
      if (g.slot === 'offhand' && wp && G[wp].two) return false;                    // no hand free
      if (g.slot === 'mainhand' && r && r.two !== g.two) return false;
      if (r && r.keep && !g.keep) return false;                                     // lifesteal and passives are your call
      return v > (r ? Math.max(-1e6, gearVal(r, st)) : 0) + (g.st.def > (r && r.st ? r.st.def : 0) ? 0.004 : 0.9);
    };
    const gain = id => gearVal(G[id], st) - (cur[G[id].slot] ? Math.max(0, gearVal(G[cur[G[id].slot]], st)) : 0);
    const top = (l, f) => { const by = {}; l.forEach(x => { const id = f(x), sl = G[id].slot; if (!by[sl] || gain(id) > gain(f(by[sl]))) by[sl] = x; }); return Object.values(by).sort((a, b) => gain(f(b)) - gain(f(a))); };
    const ref = slot => { const a = cur[slot], b = own[slot]; return a && b ? (gearVal(G[b], st) > gearVal(G[a], st) ? b : a) : a || b; };
    const wear = known ? top(banked.filter(id => beats(id, cur[G[id].slot])), x => x) : [], make = [], almost = [], hunt = [];
    for (const [id, R] of Object.entries(DATA.recipe || {})) {
      if (!G[id] || !beats(id, ref(G[id].slot))) continue;
      const L = (lv[R.s] && lv[R.s].lvl) || 0; if (L < R.req) continue;
      const miss = R.mats.filter(m => (items[m.id] || 0) < m.qty);
      if (!miss.length) make.push({ id, R }); else if (miss.length === 1) almost.push({ id, R, miss: miss[0], have: items[miss[0].id] || 0 });
    }
    const slayL = (lv.slay && lv.slay.lvl) || 1;
    for (const m of Object.values(DATA.mob)) for (const d of m.allDrops || []) {
      if (!G[d.id] || !beats(d.id, ref(G[d.id].slot)) || (m.slayReq || 1) > slayL + 5) continue;
      hunt.push({ id: d.id, m, d });
    }
    const seenH = new Set(), hunt2 = hunt.sort((a, b) => gain(b.id) - gain(a.id) || b.d.p - a.d.p).filter(h => !seenH.has(h.id) && seenH.add(h.id));
    return { known, cur, wear, make: top(make, x => x.id), almost: top(almost, x => x.id), hunt: hunt2, wornFam, st };
  }

  // ---------- 10) reports ----------
  function sessionNow() {
    return { start: sess.started, end: Date.now(), active: sum(sess.active), walking: sess.walkSecs || 0, idle: sess.idleSecs || 0, xp: sum(sess.gained), lk: lkSum(), cred: { e: sess.credEarned || 0, s: sess.credSpent || 0 },
      levels: Object.entries(sess.lvlNow).filter(([s, l]) => sess.lvl0[s] && l > sess.lvl0[s]).map(([s, l]) => ({ s, from: sess.lvl0[s], to: l })) };
  }
  function weekAgg(from, to) {
    const es = [sessionNow(), ...log].filter(e => e.start >= from && e.start < to);
    const a = { n: es.length, active: 0, walking: 0, idle: 0, xp: 0, lk: { a: 0, x: 0 }, ce: 0, cs: 0, levels: [] };
    es.forEach(e => { a.active += e.active; a.walking += e.walking; a.idle += e.idle; a.xp += e.xp; if (e.lk) { a.lk.a += e.lk.a; a.lk.x += e.lk.x; } a.ce += (e.cred && e.cred.e) || 0; a.cs += (e.cred && e.cred.s) || 0; a.levels.push(...(e.levels || [])); });
    a.on = a.active + a.walking + a.idle; a.rate = a.active > 300 ? stdRate(a) : null;
    return a;
  }
  function taskTypes(from) {
    const g = {};
    track.tasks.filter(r => r.t >= from && !r.lk).forEach(r => {
      const key = r.v === 'kill' ? `Kill ${r.w || '?'}` : `${cap(r.s)} T${r.tier ?? '?'}`;
      const b = g[key] || (g[key] = { key, s: r.s, n: 0, act: 0, xp: 0 }); b.n++; b.act += r.act; b.xp += r.xp;
    });
    return Object.values(g).filter(b => b.act >= 300).map(b => ({ ...b, rate: b.xp / b.act * 3600 })).sort((a, b) => b.rate - a.rate);
  }
  function reportHtml() {
    const now = Date.now(), w = weekAgg(now - 7 * DAY, now + 1), pw = weekAgg(now - 14 * DAY, now - 7 * DAY);
    const pct = (a, b) => (a !== null && b ? Math.round((a / b - 1) * 100) : null);
    const delta = d => (d === null ? '' : `<span style="color:${d >= 0 ? 'var(--green)' : 'var(--orange)'};font-size:11px;margin-left:4px">${d >= 0 ? '+' : ''}${d}%</span>`);
    let html = `<div class="sum" style="padding-bottom:12px"><div class="cap">Last 7 days · XP per working hour</div>
      <div class="big">${w.rate !== null ? kc(w.rate) : '—'}${delta(pct(w.rate, pw.rate))}</div>
      <div class="trio" style="margin-bottom:-12px"><div><span>XP</span><b>${kc(w.xp)}</b></div><div><span>On the game</span><b>${dur(w.on)}</b></div><div><span>Levels</span><b>${w.levels.length}</b></div></div></div>`;
    if (!w.n) return html + '<div class="msg">Play a little and your weekly report fills in here.</div>';
    // where the time went
    const seg = (v, c, t) => (w.on > 0 && v > 0 ? `<i title="${t}: ${dur(v)}" style="width:${(v / w.on * 100).toFixed(1)}%;background:${c};display:block;height:100%"></i>` : '');
    html += `<div class="sec">Where the time went</div><div style="display:flex;height:10px;border-radius:5px;overflow:hidden;background:var(--fill)">${seg(w.active, 'var(--green)', 'Working')}${seg(w.walking, 'var(--orange)', 'Walking')}${seg(w.idle, 'var(--l3)', 'Idle')}</div>
      <div class="key" style="margin-top:6px"><span><i style="background:var(--green)"></i>Working ${dur(w.active)}</span><span><i style="background:var(--orange)"></i>Walking ${dur(w.walking)}</span><span><i style="background:var(--l3)"></i>Idle ${dur(w.idle)}</span></div>`;
    if (w.on > 0 && (w.walking + w.idle) / w.on > 0.25) html += `<div class="m" style="margin-top:4px">${Math.round((w.walking + w.idle) / w.on * 100)}% of your time on the game wasn't spent working. Following the plan's order and keeping the queue full cuts most of it.</div>`;
    // XP per day
    const days = []; for (let i = 6; i >= 0; i--) { const d0 = new Date(); d0.setHours(0, 0, 0, 0); d0.setDate(d0.getDate() - i); days.push({ t: d0.getTime(), xp: 0 }); }
    [sessionNow(), ...log].forEach(e => { const d = days.find((x, i) => e.start >= x.t && (i === 6 || e.start < days[i + 1].t)); if (d) d.xp += e.xp; });
    const mx = Math.max(1, ...days.map(d => d.xp)), W = 340, H = 70, bw = W / 7;
    html += `<div class="sec">XP per day</div><svg viewBox="0 0 ${W} ${H + 14}" width="100%" style="display:block">${days.map((d, i) => { const h = Math.max(d.xp ? 3 : 1, d.xp / mx * (H - 4)); return `<rect x="${(i * bw + 4).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${h.toFixed(1)}" rx="3" style="fill:${i === 6 ? 'var(--green)' : 'var(--sel)'}"><title>${new Date(d.t).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}: ${Math.round(d.xp).toLocaleString()} XP</title></rect><text x="${(i * bw + bw / 2).toFixed(1)}" y="${H + 11}" text-anchor="middle" style="fill:var(--l2);font:10px var(--font)">${new Date(d.t).toLocaleDateString([], { weekday: 'narrow' })}</text>`; }).join('')}</svg>`;
    // best and worst task types
    const tt = taskTypes(now - 7 * DAY);
    if (tt.length >= 2) {
      const row = b => `<div class="m" style="display:flex;justify-content:space-between"><span>${icon(b.s)} ${esc(b.key)} <span style="color:var(--l3)">· ${b.n} task${b.n > 1 ? 's' : ''}</span></span><b style="color:var(--l1);font-variant-numeric:tabular-nums">${kc(b.rate)}/h</b></div>`;
      html += '<div class="sec">Best task types (XP per working hour)</div>' + tt.slice(0, 3).map(row).join('');
      if (tt.length > 3) html += '<div class="sec">Weakest task types</div>' + tt.slice(-3).reverse().map(row).join('') + '<div class="alt">Measured on tasks you finished this week. The plan already uses these numbers; reroll the weak ones when the advisor agrees.</div>';
    } else html += '<div class="m" style="margin-top:8px">Best and weakest task types show here once a few tasks have finished while the Coach was watching.</div>';
    // levels
    if (w.levels.length) html += `<div class="sec">Level-ups</div><div class="m">${w.levels.slice(0, 16).map(l => `${icon(l.s)}${cap(l.s)} ${l.from}→${l.to}`).join(' · ')}</div>`;
    // model accuracy this week
    const wk = track.tasks.filter(r => r.t >= now - 7 * DAY && r.v !== 'kill' && !r.lk && r.pu);
    if (wk.length >= 3) { const pt = wk.reduce((a, r) => a + r.pu * r.n, 0), at = wk.reduce((a, r) => a + r.act, 0), d = Math.round((at / pt - 1) * 100); html += `<div class="m" style="margin-top:8px">Your tasks took ${Math.abs(d)}% ${d >= 0 ? 'longer' : 'less time'} than the plain model predicted (${wk.length} tasks). ${cfg.useCalib !== false ? 'The plan corrects for this.' : 'Turn on corrections on the Model page to use it.'}</div>`; }
    html += creditHtml();
    return html;
  }
  function creditHtml() {
    const b = creditBudget();
    let html = '<div class="sec">Reroll credits</div>';
    if (b.bal === null && !b.earned) return html + '<div class="m">Shows once the Coach has seen your credit count (hover a queue reroll button once).</div>';
    html += `<div class="kpi"><div><div class="v">${b.bal !== null ? b.bal.toLocaleString() : '—'}</div><div class="l">credits now</div></div><div><div class="v">${b.inc !== null ? '+' + b.inc.toFixed(1) : '—'}</div><div class="l">earned per hour</div></div><div><div class="v">${b.out !== null ? '−' + b.out.toFixed(1) : '—'}</div><div class="l">spent per hour</div></div></div>`;
    if (b.inc !== null) html += `<div class="m">You can afford about ${(b.inc / 5).toFixed(1)} rerolls an hour without your balance going down.${b.net !== null && b.net < 0 ? ` Right now you're spending faster than you earn (${b.net.toFixed(1)}/hr).` : ''}</div>`;
    html += `<div class="m">The reroll advisor values a credit at ${Math.round(b.value)} XP${b.mult !== 1 ? ` (${b.mult > 1 ? 'raised — credits are getting scarce' : 'lowered — you have plenty'}; base ${cfg.creditValue}, ⚙ to change)` : ' (⚙ to change)'} and keeps ${cfg.creditReserve || 0} in reserve.</div>`;
    return html;
  }
  function parkHtml() {   // 1.18 / 1.20: the Plan tab's "New Tasks bar" card — suggestions only
    if (cfg.parking === false) return '';
    const P2 = lastPark, nm = sl => esc(sl.map(x => shortName(x.label)).join(' / '));
    if (!P2.park.length && !P2.parked.length && !P2.unpark.length) return '';
    let h = `<div class="sec">New Tasks bar — suggestions</div>${P2.bar ? '' : '<div class="m" style="color:var(--l3)">Couldn\'t see the New Tasks bar on the page yet; drag it into view once.</div>'}`;
    P2.unpark.forEach(u => { h += `<div class="qln" style="color:var(--blue)">↑ Could bring up: <b>${esc(shortName(u.opt.label))}</b> — ${esc(u.why)}</div>`; });
    P2.park.forEach(u => { h += `<div class="qln" style="color:var(--blue)">P? Could park: <b>${esc(shortName(u.opt.label))}</b> — ${esc(u.why)}</div>`; });
    P2.parked.forEach(u => { h += `<div class="qln off">P ${nm(u.slot)} — ${esc(u.why)}</div>`; });
    return h + '<div class="alt">Only suggestions — the plan never depends on them. Rows above the bar are planned as they are; rows below it never run, so they stay out of the plan until you drag them up. At most one parked row per quest, and never a step that\'s already in your queue.</div>';
  }

  function bankRouteHtml() {
    const b = bankModel(), mode = cfg.bankEnd || 'auto';
    const seen = (o, yes, no) => (o.y + o.n ? `${o.y} of ${o.y + o.n} time${o.y + o.n > 1 ? 's' : ''} ${yes}` : no);
    let html = '<div class="sec">Bank routing</div>';
    html += `<div class="m">After a gathering or processing task ends: ${seen(b.e, 'you walked to a bank first', 'not seen yet')}. ${b.learnedEnd ? '' : '(Needs 3 before it\'s used.)'}</div>`;
    html += `<div class="m">Before a processing task (coming from a fight, Vigor or Discover): ${seen(b.pr, 'you stopped at a bank first', 'not seen yet')}. ${b.learnedProc ? '' : '(Needs 3 before it\'s used.)'}</div>`;
    html += `<div class="m" style="margin-top:4px">The plan now assumes: banking tasks <b style="color:var(--l1)">${b.end ? 'end at the nearest bank' : 'end where you worked'}</b>${b.proc ? ', and processing picks its materials up at the bank on the way in' : ''}. ${b.end ? 'So the last bank walk isn\'t charged twice: the next walk starts from that bank (walks to other towns go through it anyway).' : ''}</div>`;
    html += `<div class="seg" style="margin-top:6px">${[['auto', 'Learn it'], ['bank', 'End at bank'], ['spot', 'End at task']].map(([v, t]) => `<button data-bankend="${v}" class="${mode === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    const lg = ((track.route || {}).log || []).slice(0, 4);
    if (lg.length) html += lg.map(r => `<div class="m" style="color:var(--l3)">${cap(r.from)} → ${r.to ? cap(r.to) : '?'}: ${r.walks.length ? r.walks.map(esc).join(' → ') : 'no walk'}</div>`).join('');
    return html;
  }
  function modelHtml() {
    const row = (key, title, sub) => `<label class="ovr"><input type="checkbox" data-ovk="${key}" ${cfg[key] !== false ? 'checked' : ''}><span><b>${title}</b><small>${sub}</small></span></label>`;
    let html = '<div class="sec" style="margin-top:0">Corrections</div>' +
      row('useCalib', 'Use my measured speed and XP', 'Adjust each skill (and tier) by how your finished tasks actually went') +
      row('useWalkCalib', 'Use my measured walking speed', 'Adjust walking and bank trips by how long your walks really take') +
      row('exactXp', 'Use exact XP from the game files', 'When a task matches the game\'s activity list, use its real XP and level instead of the tier curve');
    // accuracy per skill
    const sk = Object.entries(calib.skill).filter(([key]) => !key.includes('|') && key !== '*').sort((a, b) => b[1].n - a[1].n);
    html += '<div class="sec">How the model did (finished tasks)</div>';
    if (!sk.length) html += '<div class="m">Nothing measured yet. Every task that finishes while the Coach is watching gets compared with the prediction (3+ units and 45+ s of work).</div>';
    else {
      const pctTxt = v => (v === null || v === undefined ? '—' : `${v >= 1 ? '+' : '−'}${Math.abs(Math.round((v - 1) * 100))}%`);
      html += '<table><tr><th>Skill</th><th>Tasks</th><th>Time</th><th>XP</th><th>In use</th></tr>' + sk.map(([s2, c2]) => `<tr><td>${icon(s2)}${cap(s2)}</td><td>${c2.n}</td><td title="Actual time ÷ predicted">${pctTxt(c2.rawT)}</td><td title="Actual XP ÷ predicted">${pctTxt(c2.rawX)}</td><td>${c2.n >= 3 && cfg.useCalib !== false ? `×${c2.t.toFixed(2)} / ×${c2.x.toFixed(2)}` : '<span style="color:var(--l3)">not yet</span>'}</td></tr>`).join('') + '</table>';
      html += '<div class="alt">Time +12% = tasks took 12% longer than predicted. "In use" = time and XP factors the plan applies (needs 3 tasks; leans toward your average over all skills until there are more). Tiers with 3+ tasks get their own factor.' + (calib.lucky && calib.lucky['*'] ? ` Lucky tasks aren't in this table: they have their own factors, time ×${calib.lucky['*'].t.toFixed(2)} and XP ×${calib.lucky['*'].x.toFixed(2)}, from your ${calib.lucky['*'].n} lucky tasks.` : '') + '</div>';
      const last = track.tasks.filter(r => r.v !== 'kill').slice(0, 5);
      if (last.length) html += '<div class="m" style="margin-top:6px"><b style="color:var(--l1)">Latest</b></div>' + last.map(r => `<div class="m">${icon(r.s)} ${cap(r.s)} T${r.tier ?? '?'} ×${r.n}: ${dur(r.act)} (predicted ${dur(r.pu * r.n)}) · ${k(r.xp)} XP (predicted ${k(r.xu * r.n)})</div>`).join('');
    }
    // 1.19: XP per working hour by tier, from tasks you actually finished (all skilling skills together)
    const byT = {};
    track.tasks.filter(r => r.v !== 'kill' && !r.lk && typeof r.tier === 'number' && r.act > 0).forEach(r => { const b = byT[r.tier] || (byT[r.tier] = { n: 0, act: 0, xp: 0, pt: 0, px: 0 }); b.n++; b.act += r.act; b.xp += r.xp; if (r.pu && r.xu) { b.pt += r.pu * r.n; b.px += r.xu * r.n; } });
    const tiers = Object.keys(byT).map(Number).sort((a, b) => a - b);
    if (tiers.length) {
      html += '<div class="sec">XP per working hour by tier (your finished tasks)</div><table><tr><th>Tier</th><th>Tasks</th><th>Actual</th><th>Model</th></tr>' +
        tiers.map(t => { const b = byT[t]; return `<tr><td>T${t}</td><td>${b.n}</td><td><b style="color:var(--l1)">${kc(b.xp / b.act * 3600)}/h</b></td><td>${b.pt ? kc(b.px / b.pt * 3600) + '/h' : '—'}</td></tr>`; }).join('') + '</table>';
      html += '<div class="alt">Work time only (no walking). Higher tiers should climb about 30–40% per tier; if "Actual" beats "Model" for your top tiers, the corrections above already lift them in the plan.</div>';
    }
    // walking
    html += '<div class="sec">Walking</div>';
    const wk = calib.walk;
    if (!wk) html += '<div class="m">No walks measured yet. Walks of 15+ seconds that the Coach watches from start to end are compared with the map.</div>';
    else html += `<div class="m">${wk.n} walk${wk.n > 1 ? 's' : ''} measured: they take ${Math.abs(Math.round((wk.ratio - 1) * 100))}% ${wk.ratio >= 1 ? 'longer' : 'less'} than the map predicts (median). ${wk.n >= 5 ? (cfg.useWalkCalib !== false ? `The plan uses ${wk.f >= 1 ? '+' : '−'}${Math.abs(Math.round((wk.f - 1) * 100))}% walking speed.` : 'Correction is off.') : 'Needs 5 walks before it\'s used.'}</div>`;
    // 1.16: bank routing
    html += bankRouteHtml();
    // data check
    if (DATA) {
      const dc = dataCheck();
      html += '<div class="sec">Model vs the game\'s files</div>';
      if (!dc.tot) html += '<div class="m">The activity files didn\'t load, so the tier curve is all there is to go on.</div>';
      else {
        html += `<div class="m">${dc.tot} activities checked: XP off by more than 5% on ${dc.xpOff}, level requirement different on ${dc.reqOff}.${dc.opts ? ` ${dc.matched} of the ${dc.opts} skilling options in your queue matched an activity exactly${cfg.exactXp !== false ? ' and use its real numbers' : ''}.` : ''}</div>`;
        if (dc.rows.length) html += '<table style="margin-top:4px"><tr><th>Activity</th><th>Curve XP</th><th>Real XP</th><th>Lvl</th></tr>' + dc.rows.slice(0, 8).map(x => `<tr><td>${icon(x.s)}${esc(x.a.name.replace(/^(\[[^\]]*\]\s*)+/, ''))}</td><td>${x.cx}</td><td style="color:${Math.abs(x.dx) > 0.05 ? 'var(--orange)' : 'inherit'}">${x.a.xp}</td><td>${x.dr ? `<span style="color:var(--orange)">${x.a.req}</span> (curve ${tierReq(x.a.tier)})` : x.a.req}</td></tr>`).join('') + '</table>';
        if (dc.xpt) html += `<div class="m" style="margin-top:4px">XP table: ${dc.xpt.diff ? `${dc.xpt.diff} of ${dc.xpt.n} levels differ from the Coach's table` : `all ${dc.xpt.n} levels match`}.</div>`;
      }
    }
    // offers
    html += offersHtml();
    html += '<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:10px"><button class="btn" id="resetTrack">Reset measurements</button><button class="btn" id="resetOffers">Reset offer log</button></div>';
    return html;
  }
  function offersHtml() {
    const L = offers.list, rec = L.slice(-500);
    let html = `<div class="sec">Task offers seen</div>`;
    if (!L.length) return html + '<div class="m">Every new option the game rolls into your queue gets logged here. After about 30, the reroll advisor switches to "what would a reroll likely give me" instead of a rough check.</div>';
    const by = {}; rec.forEach(x => { const s2 = x.v === 'kill' ? 'slay' : x.v; const b = by[s2] || (by[s2] = { n: 0, tier: 0, nt: 0 }); b.n++; if (x.tr !== null && x.tr !== undefined) { b.tier += x.tr; b.nt++; } });
    const lk = rec.filter(x => x.lk).length, list = Object.entries(by).sort((a, b) => b[1].n - a[1].n);
    html += `<div class="m">${L.length.toLocaleString()} options logged · lucky ${(lk / rec.length * 100).toFixed(1)}% of the last ${rec.length}</div>`;
    html += list.slice(0, 10).map(([s2, b]) => `<div class="m" style="display:flex;align-items:center;gap:6px">${icon(s2)}<span style="width:58px">${cap(s2)}</span><span style="flex:1;height:6px;border-radius:3px;background:var(--fill);overflow:hidden"><i style="display:block;height:100%;width:${(b.n / rec.length * 100).toFixed(1)}%;background:var(--sel)"></i></span><span style="width:84px;text-align:right">${(b.n / rec.length * 100).toFixed(0)}%${b.nt ? ` · avg T${(b.tier / b.nt).toFixed(1)}` : ''}</span></div>`).join('');
    return html;
  }
  function statsHtml() {
    const t = cfg.statsTab || 'report';
    const seg = `<div class="seg">${[['report', 'Report'], ['model', 'Model'], ['history', 'History'], ['sync', 'Sync']].map(([kk, l]) => `<button data-stab="${kk}" class="${t === kk ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    return seg + (t === 'sync' ? cloudHtml() + updatesHtml() : t === 'model' ? modelHtml() : t === 'history' ? logHtml() : reportHtml());
  }

  // ---------- 2.1: Tips — daily tools, drops worth chasing, what paid off ----------
  const TOOLS = { stamp: { id: 'lucky_stamp', name: 'Lucky Stamp', re: /Made lucky by the Lucky Stamp/ }, seal: { id: 'bounty_seal', name: 'Bounty Seal', re: /Doubled by the Bounty Seal/ }, writ: { id: 'masters_writ', name: "Master's Writ", re: /Written with the Master's Writ/ } };
  const hasTools = () => Object.keys(TOOLS).filter(t => owned[TOOLS[t].id]);
  function toolsOn(rowEl) {   // the game shows a small stack of tool icons on every row where a tool can still be used today
    const r = rowEl && (rowEl.closest('.uq-row') || rowEl); if (!r) return [];
    return [...r.querySelectorAll('.uq-tools .uq-tools-img')].map(im => Object.keys(TOOLS).find(t => (im.getAttribute('src') || '').includes(TOOLS[t].id))).filter(Boolean);
  }
  const resetTxt = () => { const n = new Date(); return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1)).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  function writPick(rate) {   // best skilling task you could write: real tasks the game has offered, at the biggest size seen
    const by = {};
    for (const x of offers.list.slice(-2000)) { if (x.v === 'kill' || x.v === 'bard' || x.v === 'discover') continue; const kk = x.v + '|' + x.w; if (!by[kk] || x.n > by[kk].n) by[kk] = x; }
    let best = null;
    for (const x of Object.values(by)) {
      const a = DATA.act[x.v] && DATA.act[x.v].list.find(y => y.n === normAct(x.w)), lvl = lastSkills && lastSkills[x.v] && lastSkills[x.v].lvl;
      if (!a || !lvl || (a.req || 1) > lvl) continue;
      const o = offerToOption({ ...x, lk: 0 }, lastTravel); if (!o || o.low) continue;
      if (o.matIn && bank.t && (bank.items[o.matIn.id] || 0) < o.matIn.need) continue;
      const v = o.wxp - rate * (o.secs + o.bankSecs) / 3600;
      if (!best || v > best.v) best = { v, o, x };
    }
    return best;
  }
  function toolTips() {
    const have = hasTools(); if (!have.length || !lastPlan || !lastLive || !lastTravel || !lastSkills) return { have, ready: [], tips: [] };
    const ord = lastPlan.chosen.order, rate = lastPlan.chosen.xph || 0;
    const rows = ord.map((o, i) => ({ o, live: lastLive[i] })).filter(r => r.live).map(r => ({ ...r, can: toolsOn(r.live.o.rowEl || r.live.o.el) }));
    const ready = Object.keys(TOOLS).filter(t => rows.some(r => r.can.includes(t))), tips = [], used = new Set();
    // the tools go on whatever the row has selected; the advice is for the plan's pick
    const cand = { stamp: [], seal: [], writ: [] };
    for (const r of rows) {
      const { o } = r, xp = o.xp + o.slayXp;
      if (r.can.includes('stamp') && !o.lucky) {
        const a = toPlanOption(o.src, lastSkills, lastTravel, false, true), b = toPlanOption({ ...o.src, lucky: true }, lastSkills, lastTravel, false, true);
        if (a && b) cand.stamp.push({ r, v: b.wxp - a.wxp, g: b.xp + b.slayXp - a.xp - a.slayXp });
      }
      if (r.can.includes('seal') && !o.low && !o.matShort && !(o.matIn && bank.t && (bank.items[o.matIn.id] || 0) < 2 * o.matIn.need)) cand.seal.push({ r, v: o.wxp - rate * (o.secs + o.bankSecs) / 3600, g: xp });
      if (r.can.includes('writ') && !o.lucky && !o.quest) cand.writ.push({ r, v: -(o.wxp / Math.max(1, o.secs + o.bankSecs)), g: 0 });
    }
    for (const t of Object.keys(cand)) cand[t].sort((a, b) => b.v - a.v);
    // one tool per task: if stamp and seal want the same task, give it to the one that would lose more by moving
    const S = cand.stamp[0], B = cand.seal[0];
    if (S && B && S.r === B.r) { const s2 = cand.stamp[1], b2 = cand.seal[1]; if ((s2 ? s2.v : 0) + B.v > S.v + (b2 ? b2.v : 0)) cand.stamp.shift(); else cand.seal.shift(); }
    const where = r => `task ${r.live.pos}${r.live.o.selected ? '' : ' (switch it to this pick first)'}`;
    for (const t of ['stamp', 'seal']) { const c = cand[t][0]; if (!c || c.v <= 0 && t === 'stamp') continue; used.add(c.r); tips.push({ t, r: c.r, title: `${TOOLS[t].name} → ${optName(c.r.o)}`, why: `On ${where(c.r)}. About +${kc(c.g)} XP${t === 'seal' ? ' from doing it twice with no extra walk to get there' : ''}.` }); }
    const w = cand.writ.find(c => !used.has(c.r)), best = w && writPick(rate);
    if (w && best) tips.push({ t: 'writ', r: w.r, title: `Master's Writ → ${cap(best.x.v)} ${best.x.w}`, why: `Replace ${optName(w.r.o)} (task ${w.r.live.pos}), your slowest one. Set the biggest amount and the nearest place.` });
    return { have, ready, tips };
  }
  // which tool drops would be an upgrade: same tool, higher tier than any you've owned
  function toolFam(id) { const m = id.match(/^(.+?)_t?(\d+)$/); return m ? { f: m[1].replace(/_t$/, ''), t: Number(m[2]) } : null; }
  function isUpgrade(id) { const a = toolFam(id); if (!a) return false; for (const o of Object.keys(owned)) { const b = toolFam(o); if (b && b.f === a.f && b.t >= a.t) return false; } return true; }
  function chaseList() {
    const sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1, out = [];
    for (const m of Object.values(DATA.mob)) {
      const miss = (m.drops || []).filter(d => !col[d.key]); if (!miss.length || !m.name || (m.slayReq || 1) > sl) continue;
      const r = mobRates(m.name), per = miss.reduce((a, d) => a + d.p, 0), up = miss.filter(d => isUpgrade(d.id));
      const hrs = r.secPerKill / per / 3600, val = miss.reduce((a, d) => a + d.p * (isUpgrade(d.id) ? 4 : 1), 0) / r.secPerKill;
      out.push({ m, miss, up, hrs, kills: 1 / per, val: val * (sl - (m.slayReq || 1) >= 10 ? (up.length ? 0.4 : 0.1) : 1), low: sl - (m.slayReq || 1) >= 10, measured: r.measured });
    }
    // monsters 10+ levels under you only show up when they drop something better than what you own, and come last
    return out.filter(x => !x.low || x.up.length).sort((a, b) => (a.low - b.low) || (b.val - a.val));
  }
  const raidList = () => (DATA.raids || []).filter(r => r.req <= ((lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1)).map(r => { const miss = r.rare.filter(d => !owned[d.id]); return { r, miss, up: miss.filter(d => isUpgrade(d.id)), runs: miss.length ? 1 / miss.reduce((a, d) => a + d.p, 0) : 0 }; }).filter(x => x.miss.length);

  // what the Coach recommended for each row, remembered even after you click something else
  let recKeys = new Map(), rrPrev = null, toolSeen = null;
  function noteRecs() {
    if (!lastPlan) return;
    for (const o of lastPlan.chosen.order) {
      if ((cfg.locks || {})[o.rowSig]) continue;   // you picked this one: keep what was recommended before that
      const row = (lastSlots || []).find(s => s.includes(o)) || [o];
      row.forEach(x => { recKeys.delete(optKey(x.src)); recKeys.set(optKey(x.src), x === o ? 1 : 0); });
    }
    while (recKeys.size > 300) recKeys.delete(recKeys.keys().next().value);
  }
  function addTip(x) { tipLog.unshift({ t: Date.now(), ...x }); tipLog = tipLog.slice(0, 400); set({ swTips: tipLog }); cst.dirty = true; }
  function trackResults(q) {
    // rerolls: did replacing a row the Coach marked really make the plan better?
    if (lastPlan && lastSlots) {
      const now = { score: lastPlan.chosen.score, rows: new Map(q.slots.map(s => [s[0].rowSig, s.map(optKey)])), cr: q.credits, worth: new Map(rerollList().filter(r => r.ev && rerollVerdict(r).v === 'worth').map(r => [r.sig, { g: r.gain, c: r.cost || 5 }])) };
      const pv = rrPrev;
      if (pv && pv.rows.size === now.rows.size && Number.isFinite(pv.cr) && Number.isFinite(now.cr)) {
        const gone = [...pv.rows].filter(([s]) => !now.rows.has(s)), come = [...now.rows].filter(([s]) => !pv.rows.has(s));
        if (gone.length === 1 && come.length === 1 && pv.worth.has(gone[0][0]) && pv.cr - now.cr >= pv.worth.get(gone[0][0]).c && come[0][1].some(x => gone[0][1].includes(x))) addTip({ k: 'reroll', p: Math.round(pv.worth.get(gone[0][0]).g), a: Math.round(now.score - pv.score) });
      }
      // the advisor works in the background after a new plan: keep the last row marks until the new ones are in
      if (pv && !now.worth.size && [...now.rows.keys()].join() === [...pv.rows.keys()].join()) now.worth = pv.worth;
      rrPrev = now;
    }
    // daily tools: was the tool used where the Coach said?
    const rows = [q.current, ...q.slots.map(s => s.find(o => o.selected))].filter(Boolean), seen = new Set();
    for (const o of rows) for (const t of Object.keys(TOOLS)) if (o.tool === t) seen.add(t + '|' + optKey(o));
    if (toolSeen) for (const s of seen) if (!toolSeen.set.has(s) && ![...toolSeen.set].some(x => x.startsWith(s.split('|')[0] + '|') && x.split('|')[2] === s.split('|')[2])) {
      const t = s.split('|')[0], tip = toolSeen.tips.find(x => x.t === t); if (toolSeen.ready.includes(t)) addTip({ k: 'tool', w: t, f: tip && tip.key && parseName(tip.key) && s.includes(parseName(tip.key).what) ? 1 : 0 });
    }
    const tt = toolTips(); toolSeen = { set: seen, ready: tt.ready, tips: tt.tips.map(x => ({ t: x.t, key: x.t === 'writ' ? null : x.r.o.src.name })) };
    if (tt.ready.length) alertOnce('tools|' + Math.floor(Date.now() / 864e5), 'Daily tools ready', tt.tips.map(x => x.title).join(' · ') || tt.ready.map(t => TOOLS[t].name).join(', '));
  }
  // learned: how much of the promised reroll gain you really get (moves from 1 only as results come in)
  function rerollTrust() {
    const l = tipLog.filter(x => x.k === 'reroll' && x.p > 0).slice(0, 60); if (l.length < 3) return { n: l.length, f: 1 };
    const f = l.reduce((a, x) => a + x.a, 0) / l.reduce((a, x) => a + x.p, 0);
    return { n: l.length, raw: f, f: clamp(1 + l.length / (l.length + 8) * (f - 1), 0.3, 1.5) };
  }
  function resultsHtml() {
    const T = track.tasks.filter(r => r.act > 0 && !r.lk), grp = v => { const l = T.filter(r => r.cp === v), a = sum(l.map(r => r.act)); return { n: l.length, r: a ? sum(l.map(r => r.xp)) / a * 3600 : null }; };
    const c = grp(1), m = grp(0), pr = T.filter(r => r.cp === 1 && r.pu && r.xu), good = pr.filter(r => r.xp / r.act >= 0.9 * r.xu / r.pu).length, rr = tipLog.filter(x => x.k === 'reroll'), tr = rerollTrust(), tl = tipLog.filter(x => x.k === 'tool');
    const row = (a, b, tip) => `<tr title="${esc(tip || '')}"><td>${a}</td><td><b>${b}</b></td></tr>`;
    if (!c.n && !m.n && !rr.length && !tl.length) return '<div class="m">Nothing measured yet. This fills in as you finish tasks, on any connected device.</div>';
    return `<table>${row(`Coach's picks (${c.n} task${c.n === 1 ? '' : 's'})`, c.r === null ? '—' : kc(c.r) + '/h', 'XP per hour while working, walking not included')}${row(`Your own picks (${m.n})`, m.r === null ? '—' : kc(m.r) + '/h', 'Tasks where you chose something else')}${pr.length ? row('Did as well as predicted', `${good} of ${pr.length}`, 'At least 90% of the predicted XP per hour') : ''}${rr.length ? row(`Rerolls that helped`, `${rr.filter(x => x.a > 0).length} of ${rr.length}`) : ''}${tl.length ? row('Daily tools used where suggested', `${tl.filter(x => x.f).length} of ${tl.length}`) : ''}</table>
      ${tr.n >= 3 ? `<div class="m">Rerolls have given ${Math.round(tr.raw * 100)}% of what was predicted, so the Coach now counts them at ${Math.round(tr.f * 100)}%.</div>` : ''}`;
  }
  // 2.5: necklaces. Five styles, five tiers; every T5 one comes from the Ancient Demon.
  function neckHtml() {
    const G = DATA.gear || {}, src = {}, sl = (lastSkills && lastSkills.slay && lastSkills.slay.lvl) || 1;
    for (const m of Object.values(DATA.mob)) for (const d of m.allDrops || []) if (/^(stab|slash|crush|range|magic)_amulet_t\d$/.test(d.id) && G[d.id]) src[d.id] = { m, d };
    if (!Object.keys(src).length) return '';
    const st = [...MELEE, 'range', 'magic'], has = id => !!owned[id] || !!(src[id] && col[src[id].d.key]), id = (s2, t) => `${s2}_amulet_t${t}`;
    let h = '<div class="sec">Necklaces</div><table><tr><th></th>' + [1, 2, 3, 4, 5].map(t => `<th>T${t}</th>`).join('') + '</tr>' + st.map(s2 => `<tr><td>${cap(s2)}</td>${[1, 2, 3, 4, 5].map(t => `<td title="${src[id(s2, t)] ? esc(src[id(s2, t)].m.name + ', 1 in ' + src[id(s2, t)].d.one.toLocaleString()) : ''}">${has(id(s2, t)) ? '<b style="color:var(--green)">✓</b>' : '<span style="color:var(--orange)">✗</span>'}</td>`).join('')}</tr>`).join('') + '</table>';
    // per style: the next one above the best you have
    const next = st.map(s2 => { const best = [5, 4, 3, 2, 1].find(t => has(id(s2, t))) || 0; return best < 5 && src[id(s2, best + 1)] ? { s2, t: best + 1, ...src[id(s2, best + 1)] } : null; }).filter(Boolean);
    next.filter(x => x.t < 5).forEach(x => { const r = mobRates(x.m.name); h += `<div class="tip">${itemImg(x.d.id)}<div><b>${esc(x.d.name)} T${x.t}</b> <span class="m">${esc(x.m.name)}, 1 in ${x.d.one.toLocaleString()} (~${dur(x.d.one * r.secPerKill)})</span><div class="m">Weak to ${weakTxt(x.m.name)}.${sl - x.m.slayReq >= 10 ? ' It\'s 10+ levels under you, so this is for the item, not XP.' : ''}</div></div></div>`; });
    const t5 = st.filter(s2 => !has(id(s2, 5)) && src[id(s2, 5)]);
    if (t5.length) {
      const x = src[id(t5[0], 5)], r = mobRates(x.m.name), n = killsToFinish(t5.map(s2 => src[id(s2, 5)].d.p)), first = 1 / t5.reduce((a, s2) => a + src[id(s2, 5)].d.p, 0);
      h += `<div class="tip">${itemImg(id(t5[0], 5))}<div><b>T5: ${t5.map(cap).join(', ')}</b> <span class="m">${esc(x.m.name)}, 1 in ${x.d.one.toLocaleString()} each</span><div class="m">${sl < x.m.slayReq ? `Needs Slay ${x.m.slayReq} (you're ${sl}). ` : ''}Weak to ${weakTxt(x.m.name)}. First one after ~${Math.round(first).toLocaleString()} kills (~${dur(first * r.secPerKill)}), all ${t5.length} after ~${Math.round(n / 100) * 100} (~${dur(n * r.secPerKill)}${r.measured ? '' : ', estimated'}).</div></div></div>`;
    }
    return h;
  }
  // 2.5: the next Mastery trial: what it asks for, what you have, and the cheapest levels to get there
  const TRIALS = [['Feeble', 20, 900, 20, 'lucky_stamp'], ['Dire', 40, 1500, 50, 'bounty_seal'], ['Savage', 60, 2100, 110, 'masters_writ'], ['Fell', 70, 2400, 130, 'fourth_option'], ['Ancient', 80, 2700, 180, 'globe_of_skills_t2']], TRIAL_KC = [100, 250, 500, 1000, 3000];
  const ALL30 = ['life', 'spirit', 'strike', 'heft', 'sight', 'draw', 'focus', 'surge', 'dodge', 'defend', 'slay', 'vigor', 'delve', 'fortify', 'luck', 'alms', 'fish', 'cook', 'mine', 'smith', 'forage', 'craft', 'invoke', 'imbue', 'farm', 'brew', 'plunder', 'barter', 'bard', 'discover'];
  const QUEUE_SK = ['fish', 'cook', 'mine', 'smith', 'forage', 'craft', 'invoke', 'imbue', 'farm', 'brew', 'plunder', 'barter', 'bard', 'discover', 'vigor'];
  function trialHtml() {
    const sk = lastSkills || {}, have = ALL30.filter(s2 => sk[s2] && sk[s2].lvl); if (have.length < 30) return '';
    let i = 0; TRIALS.forEach((t, j) => { if (owned[t[4]]) i = j + 1; }); if (i === 3 && owned.globe_of_skills_t1) i = 4;
    if (i >= TRIALS.length) return '';
    const [nm, L, T, Q] = TRIALS[i], n = i + 1, low = nm.toLowerCase(), tot = have.reduce((a, s2) => a + sk[s2].lvl, 0), under = have.filter(s2 => sk[s2].lvl < L).sort((a, b) => sk[a].lvl - sk[b].lvl);
    const un = [[`dungeon_glyph_t${n}`, `${nm} Dungeon Glyph (fast clear)`], [`dungeon_tablet_t${n}`, `${nm} Dungeon Tablet (${TRIAL_KC[i].toLocaleString()} clears)`], [`chaos_glyph_${low}`, `Chaos ${nm} Glyph`], [`chaos_tablet_${low}`, `Chaos ${nm} Tablet`], [`gauntlet_banner_t${n}`, `Fortress Banner T${n}`], [`gauntlet_ledger_t${n}`, `Fortress Ledger T${n}`]];
    const miss = un.filter(([id]) => !owned[id]), line = (ok2, t) => `<div class="m" style="margin:3px 0"><b style="color:${ok2 ? 'var(--green)' : 'var(--orange)'}">${ok2 ? '✓' : '✗'}</b> ${t}</div>`;
    let h = `<div class="sec">Road to the ${nm} Trial</div>`;
    h += line(tot >= T, `Total level <b>${tot.toLocaleString()}</b> / ${T.toLocaleString()}${tot < T ? ` (${T - tot} to go)` : ''}`);
    h += line(!under.length, under.length ? `Every skill at ${L}: ${under.map(s2 => `${cap(s2)} ${sk[s2].lvl}`).join(', ')}` : `Every skill at ${L}`);
    h += line(!miss.length, miss.length ? `Still missing: ${miss.map(x => esc(x[1])).join(', ')}` : 'All six dungeon and Fortress unlocks');
    h += `<div class="m" style="margin:3px 0"><b>?</b> ${Q} quests finished. The Coach can't count them: check the quest's page in the game.</div>`;
    if (miss.some(x => x[0].startsWith('dungeon_tablet'))) {
      const kc2 = Math.max(0, Math.min(TRIAL_KC[i], (cfg.trialKc || {})[low] || 0));
      h += `<div class="m" style="margin:6px 0">${nm} Dungeon clears so far: <input type="number" min="0" max="${TRIAL_KC[i]}" data-trialkc="${low}" value="${kc2 || ''}" placeholder="from the game" style="width:96px;background:var(--fill);color:var(--l1);border:1px solid var(--sep);border-radius:6px;padding:3px 6px">${kc2 ? ` ${(TRIAL_KC[i] - kc2).toLocaleString()} left, ~${dur((TRIAL_KC[i] - kc2) * 180)} at 3 min each` : ''}</div>`;
    }
    // cheapest next levels: skills under the bar first, then whatever gives a level soonest
    const cost = s2 => { const v = sk[s2], r = rateFor(s2) || goalRate(s2), x = v.xp !== null && v.xp !== undefined ? v.xp : XP_TABLE[v.lvl]; return r && r.rate > 0 && XP_TABLE[v.lvl + 1] ? { s: s2, left: Math.max(0, XP_TABLE[v.lvl + 1] - x), hrs: Math.max(0, XP_TABLE[v.lvl + 1] - x) / r.rate } : null; };
    const cheap = QUEUE_SK.map(cost).filter(Boolean).sort((a, b) => a.hrs - b.hrs).slice(0, 5);
    if ((tot < T || under.length) && cheap.length) h += `<div class="m" style="margin-top:6px"><b style="color:var(--l1)">Quickest levels right now</b></div><table>${cheap.map(x => `<tr><td>${icon(x.s)} ${cap(x.s)} ${sk[x.s].lvl} → ${sk[x.s].lvl + 1}</td><td>${kc(x.left)} XP</td><td>~${dur(x.hrs * 3600)}</td></tr>`).join('')}</table>`;
    const style = under.filter(s2 => ['focus', 'surge', 'sight', 'draw', 'strike', 'heft'].includes(s2));
    if (style.length) h += `<div class="m" style="margin-top:4px">${style.map(cap).join(', ')} only go${style.length > 1 ? '' : 'es'} up by fighting that way: use ${[...new Set(style.map(s2 => (/focus|surge/.test(s2) ? 'magic' : /sight|draw/.test(s2) ? 'range' : 'melee')))].join(' or ')} on Slay monsters weak to it.</div>`;
    const want = under.filter(s2 => QUEUE_SK.includes(s2));
    if (want.length && want.some(s2 => !isFocus(s2))) h += `<div style="margin-top:6px"><button class="btn" data-roadfocus="${want.join(',')}" title="Adds these to your focus skills, so the plan stops marking them down">Focus the plan on ${want.map(cap).join(', ')}</button></div>`;
    return h;
  }
  const itemImg = id => `<img src="/assets/icons/items/${esc(id)}.png" alt="">`;
  function tipsHtml() {
    const tt = toolTips(), ch = chaseList().slice(0, 6), rl = raidList();
    const names = l => l.slice(0, 4).map(d => { const f = toolFam(d.id); return (f ? `T${f.t} ` : '') + esc(d.name); }).join(', ') + (l.length > 4 ? ` +${l.length - 4} more` : '');
    let h = '<div class="sec" style="margin-top:0">Daily tools</div>'; const road = trialHtml(), neck = neckHtml();
    if (!tt.have.length) h += '<div class="m">You don\'t have the Lucky Stamp, Bounty Seal or Master\'s Writ yet (or your bank hasn\'t been read). They come from the Mastery trial quests.</div>';
    else if (!lastPlan) h += '<div class="m">Waiting for your queue.</div>';
    else if (!tt.ready.length) h += `<div class="m">Used for today. New ones at ${resetTxt()}.</div>`;
    else h += tt.tips.map(x => `<div class="tip">${itemImg(TOOLS[x.t].id)}<div><b>${esc(x.title)}</b><div class="m">${esc(x.why)}</div></div></div>`).join('') + `<div class="m">${tt.tips.length ? 'Use them' : 'Ready, but nothing in this queue is worth one yet. Use them'} before ${resetTxt()}, when they reset.</div>`;
    h += road + scrollsHtml() + neck;
    h += '<div class="sec">Drops worth chasing</div>' + (ch.length ? ch.map(x => `<div class="tip">${itemImg((x.up[0] || x.miss[0]).id)}<div><b>${esc(x.m.name)}</b> <span class="m">~${x.hrs < 1 ? Math.max(1, Math.round(x.hrs * 60)) + ' min' : x.hrs < 10 ? x.hrs.toFixed(1) + ' h' : Math.round(x.hrs) + ' h'} per new drop${x.measured ? '' : ' (estimate)'}</span><div class="m">${x.up.length ? `Better than what you own: ${names(x.up)}. ` : ''}${x.miss.length > x.up.length ? `${x.up.length ? 'Also m' : 'M'}issing ${names(x.miss.filter(d => !x.up.includes(d)))}.` : ''}${x.low ? ' 10+ levels under you, so low XP.' : ''}</div></div></div>`).join('') : '<div class="m">You have every unique drop you can get at your Slay level.</div>');
    if (rl.length) h += '<div class="sec">Dungeons</div>' + rl.map(x => `<div class="tip">${itemImg((x.up[0] || x.miss[0]).id)}<div><b>${esc(x.r.name)}</b> <span class="m">${x.r.rare.length - x.miss.length}/${x.r.rare.length}, ~${Math.max(1, Math.round(x.runs))} runs per new rare</span><div class="m">${x.up.length ? `Better than what you own: ${names(x.up)}.` : `Missing ${names(x.miss)}.`}</div></div></div>`).join('');
    h += '<div class="sec">What paid off</div>' + resultsHtml();
    h += `<div class="sec">Devices</div><div class="m">${cloudOn() ? `Sharing with ${Object.keys(cloud.devs).length || 'no'} other device${Object.keys(cloud.devs).length === 1 ? '' : 's'}, checked ${ago(cloud.lastPull)}.` : 'This device learns on its own.'} <button class="btn" id="goSync">${cloudOn() ? 'Details' : 'Set up sharing'}</button></div>`;
    return h;
  }

  // ---------- 2.1.2: treasure scrolls — how many Bard makes, how fast Discover uses them, and which to do next ----------
  // Game rules: a Bard task of tier T can roll scrolls T0..T+1, each about 1 in 300 per action. You can hold 1 + your
  // Enchanted Lenses of each tier. A tier T scroll has ceil((T+1)/2) steps. Discover finishes a step 2% (level 1) to 10%
  // (level 99) of the time, for scrolls up to one tier above it. Your own results take over as they come in.
  const scTop = t => Math.min(10, (t ?? 0) + 1), scSteps = t => Math.ceil((t + 1) / 2);
  const scPrior = t => { const k2 = scTop(t) + 1; return k2 / (297 + k2); };
  let scrolls = null, scPrev = null, scDom = '';   // scrolls = { held: {tier: n}, left: {tier: steps left}, n, steps }
  function readScrolls() {
    const sl = [...document.querySelectorAll('.inv-slot.bank-slot')]; if (sl.length < 30) return null;   // bank not on the page
    const s = { held: {}, left: {}, n: 0, steps: 0, sig: '', vis: sl[0].getClientRects().length > 0 };
    for (const e of sl) {
      const im = e.querySelector('img'), m = im && (im.getAttribute('src') || '').match(/treasure_scroll_t(\d+)\./); if (!m || e.classList.contains('bank-placeholder')) continue;
      const t = Number(m[1]), st = e.textContent.match(/Steps:\s*(\d+)\s*\/\s*(\d+)/), left = st ? Math.max(0, st[2] - st[1]) : scSteps(t);
      scAdd(s, t, 1, left); s.sig += t + ':' + left + ' ';
    }
    return s;
  }
  function scAdd(s, t, n, steps) { const h = Math.max(0, (s.held[t] || 0) + n), l = h ? Math.max(0, (s.left[t] || 0) + steps) : 0; s.n += h - (s.held[t] || 0); s.steps += l - (s.left[t] || 0); s.held[t] = h; s.left[t] = l; }
  const scSave = () => { bank.scr = { held: scrolls.held, left: scrolls.left, n: scrolls.n, steps: scrolls.steps, t: Date.now() }; store.saveBank(); };
  function scCap() { const seen = scrolls ? Math.max(1, ...Object.values(scrolls.held)) : 1; return Math.max(seen, 1 + Object.keys(owned).filter(i => /^enchanted_lens_/.test(i)).length); }
  const scStats = () => { track.route = track.route || { endBank: { y: 0, n: 0 }, procBank: { y: 0, n: 0 }, log: [] }; return track.route.sc || (track.route.sc = { bard: {}, disc: { n: 0, steps: 0, fin: 0 } }); };
  function bardRate(t) { const p = scPrior(t), b = scStats().bard[t]; return b ? (b.got + p * 300) / (b.n + 300) : p; }
  function stepRate() { const l = clamp((lastSkills && lastSkills.discover && lastSkills.discover.lvl) || 1, 1, 99), p = 0.02 + (l - 1) / 98 * 0.08, d = scStats().disc; return d ? (d.steps + p * 200) / (d.n + 200) : p; }
  // The game shows a banner for every scroll found, step done and chest earned, and keeps it up for 2+ seconds. The bank
  // is only redrawn while it's open, so it is used to correct the number held, not to count.
  function scBanner(el) {
    const c = String(el.className), kind = /^celeb-scroll-complete\b/.test(c) ? 'fin' : /^celeb-scroll-step\b/.test(c) ? 'step' : /^celeb-scroll\b/.test(c) ? 'got' : ''; if (!kind) return;
    const im = el.querySelector('img'), m = im && (im.getAttribute('src') || '').match(/_t(\d+)\./); if (!m) return;
    const t = Number(m[1]), pr = el.textContent.match(/(\d+)\s*\/\s*(\d+)/), all = Number((el.textContent.match(/(\d+)\s+steps?\b/) || [])[1]) || scSteps(t), now = Date.now(), st = scStats(), v = scPrev ? scPrev.v : '';
    if (!scrolls) scrolls = { held: {}, left: {}, n: 0, steps: 0 };
    const recent = r => r && (r.v === v) ? r : null, r = recent(sess.task) || track.tasks.find(x => x.v === v && now - x.t < 15000);
    if (kind === 'got') { scAdd(scrolls, t, 1, all); if (v === 'bard') { const b = st.bard[scPrev.tier] || (st.bard[scPrev.tier] = { n: 0, got: 0 }); b.got++; if (r) r.sg = (r.sg || 0) + 1; } }
    // the last step may come as its own banner or only as the chest
    if (kind === 'step' || (kind === 'fin' && !(scBanner.last && scBanner.last.t === t && now - scBanner.last.at < 15000))) { scAdd(scrolls, t, 0, -1); if (v === 'discover') { st.disc.steps++; if (r) r.ss = (r.ss || 0) + 1; } }
    if (kind === 'step' && pr && pr[1] === pr[2]) scBanner.last = { t, at: now };
    if (kind === 'fin') { scBanner.last = null; scAdd(scrolls, t, -1, 0); if (v === 'discover') { st.disc.fin++; if (r) { r.sf = (r.sf || 0) + 1; r.ss = r.ss || 0; } } }
    scSave(); store.saveTrack(); lastQueueSig = '';
  }
  new MutationObserver(ms => { for (const m of ms) for (const e of m.addedNodes) if (e.nodeType === 1 && /^celeb-scroll/.test(String(e.className))) { try { scBanner(e); } catch (x) { /* ignore */ } } }).observe(document.documentElement, { childList: true, subtree: true });
  function trackScrolls(q) {
    const dom = readScrolls(), cur = q.current && parseName(q.current.name), done = q.current ? num(q.current.qtyNow || '') : NaN, pv = scPrev;
    if (!scrolls && bank.scr && Date.now() - bank.scr.t < 7 * 864e5) scrolls = { held: { ...bank.scr.held }, left: { ...bank.scr.left }, n: bank.scr.n, steps: bank.scr.steps };
    if (dom && (!scrolls || dom.vis || (scDom !== '' && dom.sig + '|' !== scDom))) { const ch = !scrolls || dom.n !== scrolls.n || dom.steps !== scrolls.steps; scrolls = { held: dom.held, left: dom.left, n: dom.n, steps: dom.steps }; if (ch) { scSave(); lastQueueSig = ''; } }
    if (dom) scDom = dom.sig + '|';
    scPrev = cur && Number.isFinite(done) ? { v: cur.verb, tier: cur.tier || 0, name: q.current.name, qty: cur.qty, done } : null;
    if (!pv || !(pv.v === 'bard' || pv.v === 'discover') || (sess.lastGap || 0) > 30) return;
    // the same task went on, or it has just ended (its last few actions are counted then)
    const same = scPrev && scPrev.name === pv.name && done >= pv.done, dk = same ? done - pv.done : (pv.qty - pv.done <= 10 ? pv.qty - pv.done : 0);
    if (!(dk > 0)) return;
    const tiers = [...Array(scTop(pv.tier) + 1).keys()], st = scStats(), r = same ? sess.task : track.tasks.find(x => x.v === pv.v && Date.now() - x.t < 15000);
    if (pv.v === 'bard') {
      const cap2 = scCap(), open = scrolls ? tiers.filter(t => (scrolls.held[t] || 0) < cap2).length / tiers.length : 1;   // a full tier can't give any, so those actions don't count against the rate
      const b = st.bard[pv.tier] || (st.bard[pv.tier] = { n: 0, got: 0 }); b.n += dk * open; if (r) r.sg = r.sg || 0;
    } else if (scrolls && tiers.some(t => (scrolls.left[t] || 0) > 0)) { st.disc.n += dk; if (r) r.ss = r.ss || 0; }
    store.saveTrack();
  }
  // what the planner needs: scrolls held and steps left per tier, the limit, and what the running task will still add or use
  function scPlan(cur) {
    if (!scrolls) return null;
    const p = cur && parseName(cur.name), done = cur ? num(cur.qtyNow || '') : NaN;
    return { held: { ...scrolls.held }, left: { ...scrolls.left }, cap: scCap(), cur: p && (p.verb === 'bard' || p.verb === 'discover') && Number.isFinite(done) ? { skill: p.verb, scT: p.tier || 0, scN: Math.max(0, p.qty - done) * (p.verb === 'bard' ? bardRate(p.tier || 0) : stepRate()) } : null };
  }
  function scrollsHtml() {
    const st = scStats(), per = r => (r > 0 ? Math.round(1 / r) : '—'), row = (a, b) => `<tr><td>${a}</td><td><b>${b}</b></td></tr>`;
    const bt = Object.entries(st.bard).filter(([, b]) => b.n >= 20).sort((a, b) => b[0] - a[0]), lvT = Math.min(10, Math.floor(((lastSkills && lastSkills.bard && lastSkills.bard.lvl) || 1) / 10));
    const T = bt.length ? Number(bt[0][0]) : lvT, br = bardRate(T), sr = stepRate(), avg = [...Array(scTop(T) + 1).keys()].reduce((a, t) => a + scSteps(t), 0) / (scTop(T) + 1);
    const cap2 = scCap(), room = scrolls ? [...Array(scTop(T) + 1).keys()].reduce((a, t) => a + Math.max(0, cap2 - (scrolls.held[t] || 0)), 0) : null, max = cap2 * (scTop(T) + 1);
    let h = '<div class="sec">Scrolls: Bard and Discover</div>';
    if (scrolls) h += `<div class="m">You hold <b>${scrolls.n}</b> scroll${scrolls.n === 1 ? '' : 's'} with <b>${scrolls.steps}</b> steps left, room for ${room} more. ${!scrolls.n ? 'Do a <b>Bard</b> task next.' : cfg.scrollMax > 0 && scrolls.n >= cfg.scrollMax ? 'Plenty: do <b>Discover</b> before any more Bard.' : room < max * 0.25 ? 'Nearly full: do <b>Discover</b> next.' : `That's about ${Math.round(scrolls.steps / sr)} Discover actions' worth.`}</div>`;
    else h += '<div class="m">Open your bank once so the Coach can count your scrolls.</div>';
    h += '<table>' + bt.map(([t, b]) => row(`Bard T${t}: actions per scroll (${Math.round(b.n)} measured)`, b.got ? per(b.got / b.n) : 'none yet')).join('') + (bt.length ? '' : row(`Bard T${T}: actions per scroll (game odds)`, per(br)));
    h += row(st.disc.n >= 20 ? `Discover: actions per step (${Math.round(st.disc.n)} measured)` : 'Discover: actions per step (game odds)', st.disc.n >= 20 ? (st.disc.steps ? per(st.disc.steps / st.disc.n) : 'none yet') : per(sr));
    if (st.disc.fin >= 3) h += row('Discover: actions per finished scroll', Math.round(st.disc.n / st.disc.fin));
    h += row('To stay even, for every 100 Bard do', `${Math.round(100 * br * avg / sr)} Discover`) + '</table>';
    const bn = Object.values(st.bard).reduce((a, x) => a + x.n, 0), bg = Object.values(st.bard).reduce((a, x) => a + x.got, 0);
    if (bn > 200 && !bg) h += '<div class="status todo" style="font-weight:500">No scrolls seen in ' + Math.round(bn) + ' Bard actions. Check that Scroll Drops, Scroll Steps and Scroll Completions are on in the game\'s notification settings: the Coach counts those banners.</div>';
    const last = track.tasks.filter(r => r.sg !== undefined || r.ss !== undefined).slice(0, 4);
    if (last.length) h += last.map(r => `<div class="m">${r.n} ${esc(r.w)}: ${r.v === 'bard' ? `${r.sg} scroll${r.sg === 1 ? '' : 's'}${r.sg ? `, 1 per ${Math.round(r.n / r.sg)}` : ''}` : `${r.ss} step${r.ss === 1 ? '' : 's'}, ${r.sf || 0} finished`}</div>`).join('');
    return h;
  }

  // ---------- quests (data from the game's quest list, bundled) ----------
  const QUESTS = (typeof SW_QUESTS !== 'undefined' ? SW_QUESTS : []).map(q => ({ id: q[0], name: q[1], req: q[2], after: q[3], steps: q[4], xp: q[5], cr: q[6], unlocks: q[7] }));
  const QBYNAME = Object.fromEntries(QUESTS.map(q => [q.name.toLowerCase(), q]));
  const QBYID = Object.fromEntries(QUESTS.map(q => [q.id, q]));
  function inferQuests(q) {
    // a quest showing in your task tooltips is in progress, so every quest before it in its chain is done
    activeQuests = new Set();
    [q.current, ...q.slots.flat()].forEach(o => { if (o) (o.quests || []).forEach(e => activeQuests.add(e.k)); });
    let ch = false;
    for (const n of activeQuests) {
      let qq = QBYNAME[n];
      if (qq && questsDone[qq.id]) { delete questsDone[qq.id]; ch = true; }
      while (qq && qq.after) { if (!questsDone[qq.after]) { questsDone[qq.after] = 2; ch = true; } qq = QBYID[qq.after]; }
    }
    if (ch) store.saveQuests();
  }
  const mobPretty = id => id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  function questLists() {
    const lv = s => (lastSkills && lastSkills[s] ? lastSkills[s].lvl : null);
    const ready = [], close = [], active = [];
    for (const q of QUESTS) {
      if (activeQuests.has(q.name.toLowerCase())) { active.push(q); continue; }
      if (questsDone[q.id]) continue;
      if (q.after && !questsDone[q.after]) continue;
      let unknown = false; const gaps = [];
      for (const [sk, L] of Object.entries(q.req)) { const have = lv(sk); if (have === null) { unknown = true; break; } if (have < L) gaps.push({ s: sk, n: L - have }); }
      if (unknown) continue;
      const xp = sum(q.xp);
      if (!gaps.length) ready.push({ q, xp }); else { const g = gaps.reduce((a, b) => a + b.n, 0); if (g <= 10) close.push({ q, xp, gaps, g }); }
    }
    ready.sort((a, b) => b.xp - a.xp); close.sort((a, b) => a.g - b.g || b.xp - a.xp);
    return { ready, close, active };
  }
  function questLine(q) {
    const kills = [...new Set(q.steps.filter(x => x.startsWith('K ')).map(x => mobPretty(x.slice(2))))];
    const xp = Object.entries(q.xp).map(([sk, v]) => `${k(v)} ${cap(sk)}`).join(', ');
    return `+${q.cr} credits · ${xp} XP · ${q.steps.length} stops from ${esc(q.steps[0].slice(2))}${kills.length ? ' · kill ' + esc(kills.join(', ')) : ''}${q.unlocks && q.unlocks.length ? ' · unlocks ' + esc(q.unlocks.map(mobPretty).join(', ')) : ''}`;
  }
  function goalsHtml() {
    const sk = lastSkills || {};
    let html = '<div class="sec" style="margin-top:0">Level goals</div>';
    if (!cfg.goals.length) html += '<div class="m" style="margin-bottom:6px">Add a goal to see how long it\'ll take at your pace and the fastest way there.</div>';
    cfg.goals.forEach((g, i) => {
      const v = sk[g.s], target = XP_TABLE[g.lvl] || 0;
      const xp = v && v.xp !== null ? v.xp : null, x0 = g.x0 !== undefined ? g.x0 : xp;
      const pct = g.done ? 100 : xp !== null && target > x0 ? Math.max(0, Math.min(100, (xp - x0) / (target - x0) * 100)) : 0;
      const left = xp !== null ? Math.max(0, target - xp) : null;
      const r = goalRate(g.s), f = fastestFor(g.s);
      html += `<div class="logc"><div class="row">${icon(g.s)}<b>${cap(g.s)} ${v ? v.lvl : '?'} → ${g.lvl}</b>${g.done ? ' <span class="tag" style="background:#1d3a28;color:#7fe0a0">reached ✓</span>' : ''}<span style="flex:1"></span>${isFocus(g.s) ? '<span class="tag fz">FOCUS</span>' : `<button class="btn" data-gfocus="${g.s}" title="Make this the focus skill in the plan">Focus</button>`}<button class="x" data-gdel="${i}" title="Remove goal">✕</button></div>
        <div class="bar"><i style="width:${pct.toFixed(1)}%"></i></div>`;
      if (!g.done) {
        html += `<div class="m">${left !== null ? left.toLocaleString() + ' XP to go' : 'waiting for your XP'}${r && left !== null ? ` · ~${dur(left / r.rate * 3600)} of work (${r.src}, ${k(r.rate)}/hr)` : ''}</div>`;
        const parts = [];
        if (f.queue) parts.push(`in your queue: ${esc(f.queue.o.label.replace(/^(\[[^\]]*\]\s*)+/, ''))} (slot ${f.queue.o.slotNo}, ${k(f.queue.r)}/hr)`);
        if (f.level) parts.push(`best at your level: ${esc(f.level)}`);
        if (parts.length) html += `<div class="m">Fastest — ${parts.join(' · ')}</div>`;
      }
      html += '</div>';
    });
    const sel = (cfg.focusSet || [])[0] || 'slay';
    html += `<div class="row" style="margin:4px 0 8px"><select id="gS">${FOCUSABLE.map(s2 => `<option value="${s2}" ${s2 === sel ? 'selected' : ''}>${cap(s2)}</option>`).join('')}</select><span class="m">to level</span><input id="gL" type="number" min="2" max="120" style="width:52px" placeholder="${sk[sel] ? sk[sel].lvl + 5 : 50}"><button class="btn" id="gAdd">Add goal</button></div>`;
    const recent = (cfg.unlocked || []).filter(u => Date.now() - u.t < 3 * 86400000);
    if (recent.length) {
      html += '<div class="sec">New unlocks</div>';
      recent.forEach(u => { html += `<div class="m">${icon(u.s)} ${cap(u.s)} ${u.lvl}: ${esc(u.names.join(', '))}</div>`; });
      html += '<div class="alt">The plan already values these higher — keep them when they show up in your queue.</div>';
    }
    html += timelineHtml();
    // quests
    const ql = questLists();
    html += '<div class="sec">Quests</div>';
    const steps = [];
    if (lastQueue) (lastSlots || []).forEach(sl => sl.forEach(x => { if (questMatters(x)) steps.push(`Slot ${x.slotNo}: <b>${esc(x.label)}</b> — ${esc(questText(x))}`); }));
    if (steps.length) html += `<div class="status todo" style="font-weight:500">Quest step in your queue: ${steps.join('<br>')}</div>`;
    if (ql.active.length) html += `<div class="m" style="margin-bottom:4px">In progress: ${ql.active.map(q => esc(q.name)).join(', ')}</div>`;
    if (!lastSkills || !Object.keys(lastSkills).length) return html + '<div class="msg">Waiting for your skill levels…</div>';
    const show = cfg.qAll ? 50 : 4;
    html += `<div class="m" style="margin:4px 0"><b style="color:var(--l1)">Ready to start (${ql.ready.length})</b> — press Done on ones you've finished so they drop off.</div>`;
    ql.ready.slice(0, show).forEach(({ q }) => { html += `<div class="logc"><div class="row"><b>${esc(q.name)}</b><span style="flex:1"></span><button class="btn" data-qdone="${q.id}">Done ✓</button></div><div class="m">${questLine(q)}</div></div>`; });
    if (ql.close.length) {
      html += '<div class="m" style="margin:6px 0 4px"><b style="color:var(--l1)">Almost there</b></div>';
      ql.close.slice(0, show).forEach(({ q, gaps }) => { html += `<div class="m" style="margin-bottom:3px">${gaps.map(g => `${g.n} ${cap(g.s)} level${g.n > 1 ? 's' : ''}`).join(' + ')} → <b style="color:var(--l1)">${esc(q.name)}</b> (+${q.cr} credits, ${k(q.xp ? sum(q.xp) : 0)} XP)</div>`; });
    }
    const nDone = Object.keys(questsDone).length;
    html += `<div class="row" style="margin-top:6px"><button class="btn" id="qAll">${cfg.qAll ? 'Show fewer' : 'Show all'}</button><span class="m">${nDone} marked done</span>${nDone ? '<button class="btn" id="qUndo">Undo last</button>' : ''}</div>`;
    return html;
  }
  function render(force) {
    shadow.querySelector('.body').style.display = cfg.collapsed ? 'none' : '';
    shadow.querySelector('.foot').style.display = cfg.collapsed ? 'none' : '';
    $('tabs').style.display = cfg.collapsed ? 'none' : '';
    $('min').textContent = cfg.collapsed ? '+' : '–';
    shadow.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === cfg.tab));
    applySize();
    if (cfg.collapsed) return;
    const ae = shadow.activeElement; if (!force && ae && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) return; // don't redraw while you're typing in settings
    const body = $('body'), scroll = body.scrollTop;
    let html = !sess ? planHtml() : cfg.tab === 'tips' && DATA ? tipsHtml() : cfg.tab === 'goals' && DATA ? goalsHtml() : cfg.tab === 'xp' ? xpHtml() : cfg.tab === 'mobs' ? mobsHtml() : cfg.tab === 'drops' && DATA ? dropsHtml() : cfg.tab === 'bank' && DATA ? bankHtml() : cfg.tab === 'ov' ? overlayHtml() : cfg.tab === 'log' ? statsHtml() : planHtml();
    if (cfg.showSettings) {
      html += `<div class="set">
        <label>Focus skills bonus %</label><input type="number" step="5" min="0" max="200" id="fw" value="${Math.round((cfg.focusWeight - 1) * 100)}">
        <label>Non-focus skills count less by %</label><input type="number" step="5" min="0" max="90" id="nfw" value="${Math.round((1 - cfg.nonFocusWeight) * 100)}">
        <label>Slay XP weight</label><input type="number" step="0.1" min="1" max="5" id="sw" value="${cfg.slayWeight}">
        <label>New collection item worth (XP)</label><input type="number" step="50" min="0" max="20000" id="cv" value="${cfg.collectionValue}">
        <label>Keep lucky/quest if within %</label><input type="number" step="1" min="0" max="50" id="kf" value="${cfg.keepFlaggedPct}">
        <label>Move speed bonus %</label><input type="number" step="1" min="0" max="200" id="sp" value="${cfg.speedPct}">
        <label>Task timer (HUD)</label><select id="hm"><option value="queue" ${cfg.hudMode === 'queue' ? 'selected' : ''}>By the queue</option><option value="top" ${cfg.hudMode === 'top' ? 'selected' : ''}>Top middle</option><option value="off" ${!cfg.showHud ? 'selected' : ''}>Off</option></select>
        <label>Panel text size %</label><input type="number" step="10" min="70" max="160" id="ts" value="${cfg.textScale || 100}">
        <label>Timer size %</label><input type="number" step="10" min="60" max="250" id="hs" value="${Math.round((cfg.hudScale || 1) * 100)}">
        <label>Warn when food is down to</label><input type="number" step="1" min="0" max="1000" id="lf" value="${cfg.lowFood}">
        <label>Warn when queue has less than (min)</label><input type="number" step="1" min="0" max="120" id="rw" value="${cfg.runwayWarnMin}">
        <label>1 reroll credit worth (XP)</label><input type="number" step="10" min="0" max="10000" id="cvr" value="${cfg.creditValue}">
        <label>Tier focus: each tier under your best counts this % less (0 = off)</label><input type="number" step="1" min="0" max="25" id="tfc" value="${cfg.tierFocus ?? 5}">
        <label>Focus skills: each tier under your best counts this % less (0 = same as above)</label><input type="number" step="5" min="0" max="40" id="ftf" value="${cfg.focusTierFocus ?? 15}">
        <label>Discover only counts when you hold a treasure scroll</label><input type="checkbox" id="dns" ${cfg.discoverNeedsScroll !== false ? 'checked' : ''}>
        <label>Discover before Bard from this many scrolls (0 = off)</label><input type="number" step="1" min="0" max="99" id="smx" value="${cfg.scrollMax}">
        <label>Always pick lucky tasks at this tier or higher (0 = use the rule below)</label><input type="number" step="1" min="0" max="10" id="lmt" value="${cfg.luckyMinTier ?? 4}">
        <label>Always pick lucky tasks within this many tiers of your best (0 = off)</label><input type="number" step="1" min="0" max="10" id="lkt" value="${cfg.luckyTiers ?? 3}">
        <label>Keep this many credits in reserve</label><input type="number" step="5" min="0" max="5000" id="crs" value="${cfg.creditReserve || 0}">
        <label>Desktop notifications</label><input type="checkbox" id="nt" ${cfg.notify ? 'checked' : ''}>
        <label>Sound</label><input type="checkbox" id="sd" ${cfg.sound ? 'checked' : ''}>
        <label>Quest focus: its tasks count this % more</label><input type="number" step="5" min="0" max="200" id="qfb" value="${cfg.questFocusBoost ?? 30}">
        <label>Tab title shows time left + rows to fix</label><input type="checkbox" id="ttl" ${cfg.tabTitle !== false ? 'checked' : ''}>
        <label>"Why" chips next to the step circles</label><input type="checkbox" id="wyc" ${cfg.showWhy !== false ? 'checked' : ''}>
        <label><b>Phone alerts</b> — ntfy topic (free ntfy app)</label><input type="text" id="ptp" placeholder="tap Make topic" value="${esc(cfg.phoneTopic || '')}">
        <label>…or Discord webhook URL</label><input type="text" id="phk" placeholder="https://discord.com/api/webhooks/…" value="${esc(cfg.phoneHook || '')}">
        <label>Text me when the queue is out of order for (min)</label><input type="number" step="1" min="0" max="60" id="fxm" value="${cfg.fixMin ?? 2}">
        <label>Phone: queue out of order</label><input type="checkbox" id="pfx" ${cfg.phoneFix !== false ? 'checked' : ''}>
        <label>Phone: queue running low</label><input type="checkbox" id="plq" ${cfg.phoneLow !== false ? 'checked' : ''}>
        <label>Phone: idle</label><input type="checkbox" id="pid" ${cfg.phoneIdle !== false ? 'checked' : ''}>
        <label>Phone: new lucky task${cfg.luckyMinTier > 0 ? ` (T${cfg.luckyMinTier} and up)` : ''}</label><input type="checkbox" id="plk" ${cfg.phoneLuck !== false ? 'checked' : ''}>
        <label>Phone: lucky Slay in the next 3 rows (Extender reminder)</label><input type="checkbox" id="pex" ${cfg.phoneExt !== false ? 'checked' : ''}>
        <label>Phone: new item for your collection</label><input type="checkbox" id="pdr" ${cfg.phoneDrop !== false ? 'checked' : ''}>
        <label><button class="btn" id="pgen">Make topic</button></label><button class="btn" id="ptest">Send test alert</button>
      </div>`;
    }
    body.innerHTML = html;
    body.scrollTop = scroll;
    if (cfg.showSettings) {
      const bind = (id, key, conv) => { const el = $(id); el.addEventListener('change', () => { cfg[key] = conv(el); store.save(); lastQueueSig = ''; tick(); }); };
      bind('fw', 'focusWeight', el => 1 + Math.max(0, Number(el.value) || 0) / 100);
      bind('nfw', 'nonFocusWeight', el => 1 - Math.min(90, Math.max(0, Number(el.value) || 0)) / 100);
      bind('sw', 'slayWeight', el => Math.max(1, Number(el.value) || 1.2));
      bind('cv', 'collectionValue', el => Math.max(0, Number(el.value) || 0));
      bind('kf', 'keepFlaggedPct', el => Math.max(0, Number(el.value) || 0));
      bind('sp', 'speedPct', el => Math.max(0, Number(el.value) || 0));
      bind('ts', 'textScale', el => Math.min(160, Math.max(70, Number(el.value) || 100)));
      bind('hs', 'hudScale', el => Math.min(2.5, Math.max(0.6, (Number(el.value) || 100) / 100)));
      bind('lf', 'lowFood', el => Math.max(0, Number(el.value) || 0));
      bind('rw', 'runwayWarnMin', el => Math.max(0, Number(el.value) || 0));
      bind('cvr', 'creditValue', el => Math.max(0, Number(el.value) || 0));
      bind('crs', 'creditReserve', el => Math.max(0, Number(el.value) || 0));
      bind('tfc', 'tierFocus', el => Math.max(0, Math.min(25, Number(el.value) || 0)));
      bind('ftf', 'focusTierFocus', el => Math.max(0, Math.min(40, Number(el.value) || 0)));
      bind('dns', 'discoverNeedsScroll', el => el.checked);
      bind('smx', 'scrollMax', el => Math.max(0, Math.round(Number(el.value) || 0)));
      bind('lmt', 'luckyMinTier', el => Math.max(0, Math.min(10, Math.round(Number(el.value) || 0))));
      bind('lkt', 'luckyTiers', el => Math.max(0, Math.min(10, Math.round(Number(el.value) || 0))));
      bind('nt', 'notify', el => el.checked);
      bind('sd', 'sound', el => el.checked);
      bind('ttl', 'tabTitle', el => el.checked);
      bind('qfb', 'questFocusBoost', el => Math.max(0, Math.min(200, Number(el.value) || 0)));
      bind('wyc', 'showWhy', el => el.checked);
      bind('ptp', 'phoneTopic', el => el.value.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64));
      bind('phk', 'phoneHook', el => (/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(el.value.trim()) ? el.value.trim() : ''));
      bind('fxm', 'fixMin', el => Math.max(0, Math.min(60, Number(el.value) || 0)));
      bind('pfx', 'phoneFix', el => el.checked);
      bind('plq', 'phoneLow', el => el.checked);
      bind('pid', 'phoneIdle', el => el.checked);
      bind('plk', 'phoneLuck', el => el.checked);
      bind('pex', 'phoneExt', el => el.checked);
      bind('pdr', 'phoneDrop', el => el.checked);
      $('pgen').addEventListener('click', () => { if (!cfg.phoneTopic) { cfg.phoneTopic = 'swcoach-' + Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8); store.save(); } render(true); flash(`Topic: ${cfg.phoneTopic} — subscribe to it in the ntfy app, then Send test alert.`); });
      $('ptest').addEventListener('click', () => { if (!phoneOn()) { flash('Set an ntfy topic (Make topic) or a Discord webhook first.'); return; } lastPhone.test = 0; phonePush('test', 'Test alert', 'Phone alerts work. You\'ll get a text for new items, lucky tasks, and when your queue needs fixing, runs low, or you go idle.'); });
      $('hm').addEventListener('change', () => { const v = $('hm').value; cfg.showHud = v !== 'off'; if (v !== 'off') cfg.hudMode = v; cfg.hudPos = null; store.save(); drawHud(); });
    }
  }

  // ---------- number badges drawn over the game's queue (our own layer; clicks pass straight through) ----------
  // quick-pick: tap an activity box left of a step circle to make that option the plan's pick for the row
  // (same as locking it on the Plan tab). Tap the plan's pick again to let the Coach choose. Only changes the Coach.
  function quickPick(row, opt) {
    cfg.locks = cfg.locks || {};
    if (cfg.locks[row] === opt) { delete cfg.locks[row]; flash('The Coach chooses that slot again.'); }
    else cfg.locks[row] = opt;
    store.save(); lastQueueSig = ''; lastOvHtml = '';
    tick();
    try { drawBadges(); } catch (er) { /* ignore */ }
  }
  (function () {
    const ovEl = $('ov');
    // keep taps on the boxes inside the Coach so the game never sees them
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend', 'dblclick'].forEach(t => ovEl.addEventListener(t, e => { if (e.target.closest && e.target.closest('.qp,.ql')) e.stopPropagation(); }));
    ovEl.addEventListener('pointerdown', e => {
      const b = e.target.closest && e.target.closest('[data-qopt]'); if (!b || e.button > 0) return;
      e.preventDefault(); quickPick(b.dataset.qrow, b.dataset.qopt);
    });
  })();
  let lastOvHtml = '';
  // phone: is the middle of this row inside every scrolling box around it (the queue list) and the screen?
  function inView(el) {
    const r = el.getBoundingClientRect(), cy = r.top + r.height / 2;
    if (cy < 0 || cy > window.innerHeight) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const st = getComputedStyle(p); if (!/(auto|scroll|hidden)/.test(st.overflowY)) continue;
      const b = p.getBoundingClientRect(); if (cy < b.top || cy > b.bottom) return false;
    }
    return true;
  }
  function drawBadges() {
    const ov = $('ov');
    if (!lastPlan) { ov.innerHTML = ''; lastOvHtml = ''; return; }
    // phone 2.0: the game's "Task N · pick one" list is open — hide the queue marks and tag the Coach's pick on its card
    const sheet = document.getElementById('uq-sheet');
    if (sheet && sheet.getBoundingClientRect().height > 40) {
      let sh = '';
      const n = Number((txt(sheet.querySelector('.uq-sheet-title')).match(/Task\s*(\d+)/i) || [])[1]);
      const qq = readQueue(), slotOpts = n ? qq.slots[n - 1] : null;
      const pick = slotOpts && lastPlan.chosen.order.find(o => o.rowSig === slotOpts[0].rowSig);
      if (pick) {
        const all = (lastSlots && lastSlots.find(sl => sl.includes(pick))) || [pick];
        sheet.querySelectorAll('.uq-sheet-card').forEach(card => {
          const nm = txt(card.querySelector('.tt-name')); const b = card.getBoundingClientRect(); if (!nm || b.height < 10) return;
          const x = all.find(y => y.label === nm || optName(y) === nm.replace(/^(\[[^\]]*\]\s*)+/, '').trim());
          if (!x) return;
          const isPick = x === pick, dq = isPick ? null : planDelta(x);
          const lbl = isPick ? `★ Coach pick${x.lucky ? ' · lucky' : ''}${questMatters(x) ? ` · quest ${x.qn}/${x.qm}` : x.qLate ? ' · for XP, quest step is later' : ''}` : (dq === null ? '' : deltaTxt(dq) === 'same' ? '≈ same as pick' : deltaTxt(dq) + ' vs pick');
          if (!lbl) return;
          sh += `<div class="shk${isPick ? ' on' : ''}" style="left:${Math.round(b.left)}px;top:${Math.round(b.top)}px;width:${Math.round(b.width)}px;height:${Math.round(b.height)}px"><span>${esc(lbl)}</span></div>`;
        });
      }
      if (sh !== lastOvHtml) { ov.innerHTML = sh; lastOvHtml = sh; }
      return;
    }
    if (MOBILE && !cfg.collapsed) { if (lastOvHtml) { ov.innerHTML = ''; lastOvHtml = ''; } return; }   // phone: the panel's "Do this" list covers it; marks come back when the panel is folded
    const showBd = cfg.showBadges && cfg.sidecar === false;   // with the row info on, the step numbers live there instead
    const live = assign(lastPlan, readQueue()) || [];
    let html = '';
    live.forEach((m, i) => {
      if (!m) return;
      let r = m.o.el.getBoundingClientRect(), hint = '';
      const visible = r.width > 4 && r.height > 4 && getComputedStyle(m.o.el).visibility !== 'hidden';
      if (!visible) { // options folded away: put the badge on the slot itself and say which option to pick
        const sel = m.row.find(x => x.selected);
        const rr = (sel && sel.el.getBoundingClientRect()) || m.o.rowEl.getBoundingClientRect();
        r = rr.width > 4 ? rr : m.o.rowEl.getBoundingClientRect();
        if (!m.o.selected && m.o.pos !== undefined) hint = POS[m.o.pos] || '';
      }
      if (r.width < 2 && r.height < 2) return;
      if (showBd) html += `<div class="bd ${m.done ? 'ok' : ''}" style="left:${Math.round(r.left - 8)}px;top:${Math.round(r.top - 8)}px">${i + 1}${hint ? '<small>pick ' + hint + '</small>' : ''}</div>`;
    });
    if ((cfg.sidecar !== false || cfg.showSummary !== false || cfg.quickPick !== false) && lastPlan) {
      const qq = readQueue(), liveS = assign(lastPlan, qq) || [];
      const { chosen, travel, start } = lastPlan;
      let prev = start, minTop = Infinity, colLeft = null;
      const leftOf = el => { let L = el.getBoundingClientRect().left; for (const c of el.querySelectorAll('*')) { const b = c.getBoundingClientRect(); if (b.width > 2 && b.height > 2 && !host.contains(c) && !c.closest('[class*="tooltip"]')) L = Math.min(L, b.left); } return L; };
      const rowsL = qq.slots.map(sl => sl[0] && sl[0].rowEl ? leftOf(sl[0].rowEl) : Infinity).concat(qq.currentEl ? [leftOf(qq.currentEl)] : []);
      const qLeft = Math.min(...rowsL) - 8 - (cfg.sidecarShift || 0);
      const lines = [];
      chosen.order.forEach((o, i) => {
        const from = prev; prev = P.endOf(o);
        const m = liveS[i]; if (!m || !m.o.rowEl) return;
        const r = m.o.rowEl.getBoundingClientRect(); if (r.width < 6 || r.height < 6) return;
        const act = m.done ? '✓' : [m.pos === i + 1 ? '' : `↕${m.pos}→${i + 1}`, m.o.selected ? '' : `☝${POS[m.o.pos] || ''}`].filter(Boolean).join(' ');
        const wasted = (chosen.wasted || []).includes(o);
        const q = o.qk ? ` <span style="color:#8fd0ff">Q${o.qn}/${o.qm}</span>` : '';
        const warn = o.note || wasted ? ' <span style="color:#ffb15c">⚠</span>' : '';
        const lock = isLocked(o) ? ' 🔒' : '';
        // big step-number circle left of the queue: green = this row is set right, yellow = move it here / pick another option
        const pkSug = cfg.parking !== false && lastPark.park.find(u => u.slot.includes(o));   // 1.20: park = suggestion only
        const upq = false;
        const hint = m.done ? '' : (!m.o.selected && m.o.pos !== undefined ? (MOBILE ? 'switch' : `pick ${POS[m.o.pos] || ''}`) : '');
        const cx = Math.round(Number.isFinite(qLeft) ? qLeft : r.left - 8), cy = Math.round(r.top + r.height / 2);
        const circle = cfg.sidecar !== false ? `<div class="bd big ${m.done ? 'ok' : ''}${upq ? ' upq' : ''}" title="${esc(o.label)}${act && !m.done ? ' — ' + act : ''}${upq ? '\nDrag this row above the New Tasks bar: ' + esc((lastPark.unpark.find(u => u.slot.includes(o)) || {}).why || '') : ''}">${i + 1}${hint ? `<small>${esc(hint)}</small>` : ''}</div>` : '';
        const slot = (lastSlots && lastSlots.find(sl => sl.includes(o))) || [o];
        let boxes = '', qlab = '';
        if (cfg.quickPick !== false) {
          const liveBy = new Map((m.row || []).map(x => [optKey(x), x]));
          const rects = slot.map(x => { const lv = liveBy.get(optKey(x.src)); const b = lv && lv.el && lv.el.getBoundingClientRect(); return { x, lv, left: b && b.width > 2 ? b.left : null }; });
          const allVis = rects.every(t => t.left !== null);
          rects.sort((a, b) => allVis ? a.left - b.left : (a.lv ? a.lv.pos : 9) - (b.lv ? b.lv.pos : 9));
          boxes = '<div class="qp">' + rects.map(({ x }) => {
            const pk = x === o, sk3 = x.skill === 'kill' ? 'slay' : x.skill, tr = tierOf(x.label), qm = questMatters(x, chosen);
            const dq = pk ? null : planDelta(x);
            const tip = `${x.label} @ ${x.node.name}${dq !== null ? `\nWhole plan if you pick this: ${deltaTxt(dq) === 'same' ? 'about the same' : deltaTxt(dq) + ' XP/hr'}` : ''}\n~${k(pickRate(x, from, travel))}/h with walking${x.lucky ? (x.autoLucky ? '\n★ Lucky — always picked (within ' + cfg.luckyTiers + ' tiers of your best)' : '\n★ Lucky') : ''}${x.paired ? '\n◎ Slay pair' : ''}${x.qk ? `\n${questText(x)}` : ''}${x.colMiss ? '\n◆ ' + x.colNote : ''}${x.note ? '\n⚠ ' + x.note : ''}\n${pk ? (isLocked(x) ? 'Your pick — tap again to let the Coach choose' : 'The Coach\'s pick — tap to keep it') : 'Tap to make this the pick'}`;
            return `<button class="qb${pk ? ' pk' : ''}${x.lucky ? ' lk' : ''}${qm ? ' qs' : ''}${x.low ? ' lo' : ''}${x.paired ? ' pr' : ''}" data-qrow="${esc(o.rowSig)}" data-qopt="${esc(optKey(x.src))}" title="${esc(tip)}">${cornerMark(x)}${icon(sk3)}${tr !== undefined ? `<span class="tr">${tr}</span>` : ''}${pk && isLocked(x) ? '<span class="pin"></span>' : ''}</button>`;
          }).join('') + '</div>';
        }
        if (cfg.showQuestTags !== false) {   // which quest this row moves forward (the pick first, else a quest option you could pick)
          const qx = questMatters(o, chosen) ? o : slot.find(x => x !== o && questMatters(x, chosen));
          if (qx) {
            const fin = questFinishes(qx), pk = qx === o;
            const nm = (qx.qName || 'Quest').replace(/^The\s+/i, '');
            qlab = `<button class="ql${pk ? ' on' : ' off'}${fin ? ' fin' : ''}" data-qrow="${esc(o.rowSig)}" data-qopt="${esc(optKey(qx.src))}" title="${esc(questText(qx) + (qx.qNote ? '\n' + qx.qNote : '') + (pk ? '\nThis row\'s pick' : '\nNot picked — tap to pick it'))}"><span>${esc(nm)}</span><b>${fin ? 'finishes' : `${qx.qn}/${qx.qm}`}</b></button>`;
          }
        }
        const rrH = rerollFor(o.rowSig);
        const rrS = rrH && rerollShade(o.rowSig);
        const rrChip = rrH ? `<span class="rrh ${rrS ? rrS.cls : ''}" title="${esc(`${rrS ? `${rrS.name} (${rrS.rank} of ${rrS.of}) — darker = more XP/hr from rerolling.\n` : ''}Reroll this row: ${rrH.ev ? `likely +${k(rrH.gain)} weighted XP/hr${rrH.pBetter !== undefined ? `, better ${Math.round(rrH.pBetter * 100)}% of the time` : ''}` : `its best option costs you ~${k(rrH.gain)} weighted XP/hr`} (${rrH.why}).\n~${k(rerollVerdict(rrH).extra)} XP over this queue${rrH.cost ? ` for ${rrH.cost} credits` : ''}.\nPick the option you'd keep first — a reroll keeps your pick and replaces the other two.`)}">↻</span>` : '';
        const wp = cfg.showWhy !== false && slot.length > 1 ? whyPick(o, slot) : null;
        const whyChip = wp ? `<span class="why${wp.tie ? ' tie' : ''}" title="${esc(wp.text)}">${esc(wp.tag)}</span>` : '';
        const qs = Math.round(Math.max(22, Math.min(32, r.height * 0.62)));
        const pkChip = pkSug ? (() => { const lv = (m.row || []).find(x => optKey(x) === optKey(pkSug.opt.src)); return `<span class="pks" title="${esc(pkSug.why + (lv && !lv.selected ? `\n(The quest option is the ${POS[lv.pos] || ''} one.)` : ''))}">P?</span>`; })() : '';
        const inRow = MOBILE && cx < 150;   // phone: not enough room left of the queue
        if (inRow && !inView(m.o.rowEl)) return;   // scrolled out of the queue list: don't spill over the game's bottom bar
        if (inRow) html += `<div class="qrow in" style="left:${Math.round(r.left + 2)}px;top:${cy}px;--qs:${qs}px">${circle}${rrChip}</div>`;
        else if (qlab || boxes || circle || rrChip || pkChip || whyChip) html += `<div class="qrow" style="left:${cx}px;top:${cy}px;--qs:${qs}px">${qlab}${pkChip}${rrChip}${whyChip}${boxes}${circle}</div>`;
        minTop = Math.min(minTop, r.top); colLeft = colLeft === null ? r.left : Math.min(colLeft, r.left);
      });
      // 1.18: rows to park below the New Tasks bar (blue P) and rows already parked there (grey P)
      if (cfg.parking !== false && cfg.sidecar !== false) {
        const parkRows = [...lastPark.unpark.map(x => ({ ...x, kind: 'up' })), ...lastPark.parked.map(x => ({ ...x, kind: x.extra ? 'extra' : 'wait' }))];
        for (const pr of parkRows) {
          const sig = pr.slot[0] && pr.slot[0].rowSig, row = qq.slots.find(sl => sl[0].rowSig === sig); if (!row) continue;
          const r = row[0].rowEl.getBoundingClientRect(); if (r.width < 6 || r.height < 6) continue;
          const lv = pr.opt && row.find(x => optKey(x) === optKey(pr.opt.src));
          const pk = lv && !lv.selected ? `pick ${POS[lv.pos] || ''}` : '';
          const small = pr.kind === 'up' ? `↑ up?${pk ? ' · ' + pk : ''}` : pr.kind === 'extra' ? 'extra' : 'waiting';
          const done = false;
          const cx = Math.round(Number.isFinite(qLeft) ? qLeft : r.left - 8), cy = Math.round(r.top + r.height / 2);
          const inRow = MOBILE && cx < 150;
          if (inRow && !inView(row[0].rowEl)) continue;
          html += `<div class="qrow${inRow ? ' in' : ''}" style="left:${inRow ? Math.round(r.left + 2) : cx}px;top:${cy}px;--qs:${Math.round(Math.max(22, Math.min(32, r.height * 0.62)))}px"><div class="bd big ${done ? 'ok' : pr.kind === 'up' ? 'wait upq' : 'wait'}" title="${esc(pr.why)}">P<small>${esc(small)}</small></div></div>`;
        }
      }
      const cr = qq.currentEl && qq.currentEl.getBoundingClientRect();
      if (colLeft !== null && cfg.showSummary !== false) {
        const bfT = bankFoodTotal(), dsc = dash.scrolls && Date.now() - dash.scrolls.t < 6 * 3600e3 ? dash.scrolls.count : null;
        const todo = liveS.filter(x => x && !x.done).length;
        const bits = [`<b style="color:#f2c75c">${k(chosen.xph)}/h</b>`, todo ? `<span style="color:#ffd866" title="slots to change">✎${todo}</span>` : '<span style="color:#7fe0a0">✓</span>'];
        const rws = runwaySecs();   // 1.19: queue time left sits on the summary line too, not only in the task timer
        if (rws !== null) bits.push(`<span style="color:${cfg.runwayWarnMin > 0 && rws < cfg.runwayWarnMin * 60 ? '#ffb15c' : '#c9cfe0'}" title="Time until your queue runs out (current task + every planned slot, walking included)">⏱${dur(rws)}</span>`);
        const act = actualRate();   // 1.22: what you're really getting this session vs the plan
        if (act !== null) bits.push(`<span style="color:${act >= chosen.xph * 0.9 ? '#7fe0a0' : act >= chosen.xph * 0.7 ? '#ffd866' : '#ff9a9a'}" title="${esc(`Actual this session: ${Math.round(act).toLocaleString()} XP/hr (working + walking)\nPlan estimate: ${Math.round(chosen.xph).toLocaleString()} XP/hr`)}">now ${kc(act)}</span>`);
        if (bfT !== null) {   // 1.22: food runway — what's left after the queue, or the step where it runs out
          const outO = chosen.foodOut && chosen.foodOut.size ? chosen.order.find(o => chosen.foodOut.has(o)) : null;
          const outN = outO ? chosen.order.indexOf(outO) + 1 : 0, fe = chosen.foodEnd;
          const killMob = (chosen.order.find(o => o.skill === 'kill') || {}).label, pk = killMob ? parseName(killMob) : null;
          const fpk = pk ? foodPerKill(pk.what) : null;
          const tip = `Cooked food in the bank: ${bfT.toLocaleString()}${fpk ? ` (~${Math.floor(bfT / fpk).toLocaleString()} kills at ${fpk.toFixed(1)} per kill)` : ''}` +
            (outN ? `\nRuns out during step ${outN} (${shortName(outO.label)}) — add a Fish/Cook task before it` : fe !== null && fe !== undefined ? `\nAfter this queue: ~${Math.max(0, Math.round(fe)).toLocaleString()}` : '');
          bits.push(`<span style="color:${outN ? '#ff9a9a' : bfT < cfg.foodMin ? '#ffb15c' : '#c9cfe0'}" title="${esc(tip)}">🍖${kc(bfT)}${outN ? ` out@${outN}` : fe !== null && fe !== undefined ? '→' + kc(Math.max(0, fe)) : ''}</span>`);
        }
        const rrN = rerollList().filter(rr => rerollVerdict(rr).v === 'worth').length;
        if (rrN) bits.push(`<span style="color:#ff9f0a" title="Rows worth rerolling (the orange ↻ circles)">↻${rrN}</span>`);
        if (dsc !== null) bits.push(`📜${dsc}`);
        if (cfg.combat === false) bits.push('<span style="color:#ff9a9a">⚔off</span>');
        const top = cr && cr.height > 4 ? cr.top - 2 : minTop - 22;
        const sL = Math.round(Number.isFinite(qLeft) ? qLeft : colLeft - 8), sIn = MOBILE && sL < 220;
        html += `<div class="sc sm${sIn ? ' in' : ''}" style="left:${sIn ? Math.round(colLeft + 2) : sL}px;top:${Math.round(top)}px">${bits.join(' · ')}</div>`;
      }
    }
    if (cfg.showBankTags !== false && lastSlots && lastPlan) {   // walk to the nearest bank on every option icon
      const info = {};
      lastSlots.forEach(sl => sl.forEach(x => { info[optKey(x.src)] = { s: x.node.w / lastPlan.travel.speed, nb: NO_BANK.includes(x.skill) }; }));
      const picks = new Set(lastPlan.chosen.order.map(o => optKey(o.src)));
      readQueue().slots.forEach(sl => sl.forEach(o => {
        if (MOBILE && o.rowEl && !inView(o.rowEl)) return;
        const inf = info[optKey(o)]; if (!inf || !o.el) return;
        const r = o.el.getBoundingClientRect();
        if (r.width < 6 || r.height < 6 || getComputedStyle(o.el).visibility === 'hidden') return;
        const cls = inf.nb ? 'nb' : inf.s <= 30 ? 'g' : inf.s <= 75 ? 'y' : 'r';
        html += `<div class="bk ${cls}${picks.has(optKey(o)) ? ' pk' : ''}" style="left:${Math.round(r.right - 1)}px;top:${Math.round(r.bottom - 1)}px" title="">${mmss(inf.s)}</div>`;
      }));
    }
    if (html !== lastOvHtml) { ov.innerHTML = html; lastOvHtml = html; }
    applyTipHide();
  }
  // When the game shows a pop-up (hovering a task, skill, item…), anything of ours on top of it fades out
  // until the pop-up closes. Only reads where the pop-ups are; never touches them.
  // 1.19: only real hover pop-ups hide the overlay. Anything that stays up for more than 4 s (a panel you clicked
  // open, a pinned window) or covers more than 20% of the screen is a panel, not a pop-up, and is ignored.
  const tipSeen = new WeakMap(); let tipHiders = [];
  function visibleTips() {
    const out = [], vw = window.innerWidth, vh = window.innerHeight, now = Date.now(); tipHiders = [];
    document.querySelectorAll('[class*="tooltip" i],[role="tooltip"]').forEach(el => {
      if (host.contains(el)) return;
      const r = el.getBoundingClientRect();
      const vis = !(r.width < 8 || r.height < 8 || r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) &&
        !(el.checkVisibility ? !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : getComputedStyle(el).visibility === 'hidden');
      if (!vis) { tipSeen.delete(el); return; }
      if (!tipSeen.has(el)) tipSeen.set(el, now);
      if (r.width * r.height > vw * vh * 0.2) return;   // a panel or layer, not a pop-up
      if (now - tipSeen.get(el) > 4000) return;          // stayed up: a panel you opened, not a hover pop-up
      out.push(r); tipHiders.push(String(el.className).slice(0, 40));
    });
    const dp = cfg.hideOnApps === false ? null : document.getElementById('dashboard-panel'), dr = dp && dp.getBoundingClientRect();   // 2.3
    if (dr && dr.width > 8 && dr.height > 8 && getComputedStyle(dp).visibility !== 'hidden') { out.push(dr); tipHiders.push('dashboard'); }
    return out;
  }
  setInterval(() => { try { applyTipHide(); } catch (e) { /* ignore */ } }, 1000);   // so a panel stops hiding the overlay after 4 s
  function applyTipHide() {
    const ov = $('ov'), h = $('hud');
    const tips = cfg.hideUnderTips === false ? [] : visibleTips();
    const hit = el => { if (!tips.length) return false; const r = el.getBoundingClientRect(); return tips.some(t => r.left < t.right + 4 && r.right > t.left - 4 && r.top < t.bottom + 4 && r.bottom > t.top - 4); };
    for (const el of ov.children) el.classList.toggle('tth', hit(el));
    h.classList.toggle('tth', hit(h));
  }
  // 2.3: any app on the game's left-hand menu (Bank, Quests, Mobs, Collections, Settings...) opens in one window. While it's
  // open the Coach gets out of the way; it comes back when you close it. Watching that window's style makes both instant.
  // The Dashboard is a small panel you can keep open while playing, so only what it covers is hidden (see visibleTips).
  let appEl = null, appObs = null;
  function checkApp() {
    if (!appEl || !appEl.isConnected) {
      appEl = document.querySelector('.modal-overlay'); if (appObs) appObs.disconnect(); appObs = null;
      if (appEl) { appObs = new MutationObserver(checkApp); appObs.observe(appEl, { attributes: true, attributeFilter: ['style', 'class'] }); }
    }
    const open = cfg.hideOnApps !== false && !!appEl && getComputedStyle(appEl).display !== 'none' && getComputedStyle(appEl).visibility !== 'hidden';
    host.classList.toggle('appopen', open);
    host.classList.toggle('appall', open && cfg.hidePanelOnApps !== false);
  }
  setInterval(() => { try { checkApp(); } catch (e) { /* ignore */ } }, 700);
  let tipRaf = 0;
  const schedTips = () => { if (tipRaf) return; tipRaf = requestAnimationFrame(() => { tipRaf = 0; try { applyTipHide(); } catch (er) { /* ignore */ } }); };
  ['mouseover', 'mouseout', 'scroll', 'wheel'].forEach(t => document.addEventListener(t, () => { schedTips(); setTimeout(schedTips, 150); setTimeout(schedTips, 450); }, { capture: true, passive: true }));

  // ---------- HUD: current task timer, or walking timer ----------
  function currentEstimate(q) {
    if (!q.current || !DATA) return null;
    const p = parseName(q.current.name); if (!p) return null;
    const done = num(q.current.qtyNow || ''); if (!Number.isFinite(done)) return null;
    const left = Math.max(0, p.qty - done);
    let perUnit = null;
    const c = sess.cur;
    if (c && c.name === q.current.name && done - c.p0 >= 3 && c.activeT > 30) perUnit = c.activeT / (done - c.p0); // measured on this task
    if (!perUnit && lastTravel) { const po = toPlanOption(q.current, lastSkills || {}, lastTravel); if (po) perUnit = po.perUnit; }
    return { p, done, left, secs: perUnit ? left * perUnit : null };
  }
  function rwHtml() {
    const r = runwaySecs(); if (r === null) return '';
    const low = cfg.runwayWarnMin > 0 && r < cfg.runwayWarnMin * 60;
    return `<div class="ht" style="color:${low ? '#ffb15c' : '#8a93ad'}">Queue: ~${dur(r)} left</div>`;
  }
  function drawHud() {
    const h = $('hud');
    if (!cfg.showHud || !lastQueue || !sess || (MOBILE && !cfg.collapsed)) { h.style.display = 'none'; return; }
    const q = lastQueue, st = sess.walk;
    let html = '';
    if (sess.raidingNow && sess.raid) {
      const R = sess.raid, rate = R.secs > 60 ? R.xp / R.secs * 3600 : null;
      h.classList.remove('walk');
      html = `${icon(R.s)}<div><div class="hn">In a raid · ${R.s === 'delve' ? 'Dungeon' : 'Fortress'}</div><div class="ht">+${k(R.xp)} ${cap(R.s)} XP · ${dur((Date.now() - R.t0) / 1000)}${rate ? ` · ${k(rate)}/h` : ''}</div><div class="ht" style="color:#8a93ad">Queue waits until you're back</div></div>`;
    } else if (sess.walkingNow && st) {
      const left = st.total !== null ? Math.max(0, st.total - (Date.now() - st.t0) / 1000) : null;
      const pct = st.total ? Math.min(100, (Date.now() - st.t0) / 10 / st.total) : 0;
      h.classList.add('walk');
      html = `${icon('vigor')}<div><div class="hn">Walking to ${esc(st.dest)}</div><div class="hb"><i style="width:${pct}%"></i></div><div class="ht">${left !== null ? '~' + fmt(left) + ' left' : 'on the way'}</div>${rwHtml()}</div>`;
    } else if (q.current) {
      const e = currentEstimate(q);
      if (!e) {   // 1.19: keep showing the queue time even when this task's progress can't be read
        const rw = rwHtml(); if (!rw) { h.style.display = 'none'; return; }
        h.classList.remove('walk');
        html = `<div><div class="hn">${esc(q.current.name.replace(/^(\[[^\]]*\]\s*)+/, ''))}</div>${rw}</div>`;
      } else {
      h.classList.remove('walk');
      const sk = e.p.verb === 'kill' ? 'slay' : e.p.verb;
      html = `${icon(sk)}<div><div class="hn">${esc(e.p.what)}</div><div class="hb"><i style="width:${Math.min(100, e.done / e.p.qty * 100)}%"></i></div><div class="ht">${e.done}/${e.p.qty} · ${e.secs !== null ? '~' + fmt(e.secs) + ' left' : 'timing…'}</div>${rwHtml()}</div>`;
      }
    } else { h.style.display = 'none'; return; }
    h.innerHTML = html + '<button class="hgrip" title="Drag to resize the timer · double-click to reset">⇲</button>';
    h.style.display = 'flex';
    const sc = cfg.hudScale || 1, scl = sc !== 1 ? ` scale(${sc})` : '';
    if (cfg.hudPos) { h.style.left = cfg.hudPos.left + 'px'; h.style.top = cfg.hudPos.top + 'px'; h.style.transformOrigin = 'top left'; h.style.transform = scl || 'none'; }
    else if (cfg.hudMode === 'queue' && q.currentEl) {
      const r = q.currentEl.getBoundingClientRect(); const w = h.offsetWidth * sc || 220;
      h.style.left = Math.max(4, r.left - w - 12) + 'px'; h.style.top = Math.max(4, r.top) + 'px'; h.style.transformOrigin = 'top left'; h.style.transform = scl || 'none';
    } else { h.style.left = '50%'; h.style.top = '8px'; h.style.transformOrigin = 'top center'; h.style.transform = 'translateX(-50%)' + scl; }
  }
  function trackWalk(status, q) {
    if (status.walking) {
      if (!sess.walk || sess.walk.dest !== status.dest) {
        const destNode = (DATA.mob[(status.dest || '').toLowerCase()] && P.findNode(WORLD, DATA.mob[status.dest.toLowerCase()].node)) || P.findNode(WORLD, status.dest || '');
        const from = sess.lastNode ? P.findNode(WORLD, sess.lastNode) : null;
        sess.walk = { dest: status.dest, t0: Date.now(), total: destNode && from && lastTravel ? lastTravel.T(from, destNode) : null, raw: destNode && from && lastTravelRaw ? lastTravelRaw.T(from, destNode) : null, gap: 0 };
      } else sess.walk.gap = Math.max(sess.walk.gap || 0, sess.lastGap || 0);
    } else {
      const w = sess.walk;   // a walk just ended: compare it with the map's prediction (only clean ones: watched the whole way)
      if (w && w.raw && w.raw >= 15 && (w.gap || 0) <= 12 && (sess.lastGap || 0) <= 12) {
        const act = (Date.now() - w.t0) / 1000;
        if (act > 3) { track.walks.unshift({ t: Date.now(), raw: Math.round(w.raw * 10) / 10, act: Math.round(act * 10) / 10, to: w.dest }); track.walks = track.walks.slice(0, 200); store.saveTrack(); computeCalib(); }
      }
      sess.walk = null;
      if (q.current) { // remember where we are, for the next walk's timer
        const p = parseName(q.current.name);
        const nd = p && p.verb === 'kill' ? (DATA.mob[p.what.toLowerCase()] || {}).node : q.current.where;
        if (nd && !/Moving/.test(nd)) sess.lastNode = nd;
      }
    }
  }

  // ---------- 1.16: bank routing, learned from your own walks ----------
  // When the current task changes, note the first one or two places you walk to. If the task that just ended banks
  // (gather / process), was the first walk to a bank (a deposit)? If the new task is processing and the one before it
  // didn't bank, did you stop at a bank first (picking up materials)? 3+ sightings decide the plan's bank model.
  const isBankName = d => !!d && (/\bbank$|northbank$|southbank$/i.test(d.trim()) || (P.findNode(WORLD, d) || {}).t === 'B');
  function taskInfo(o) {
    const p = o && parseName(o.name); if (!p) return null;
    const nd = p.verb === 'kill' ? null : P.findNode(WORLD, o.where || '');
    return { key: optKey(o), v: p.verb, what: p.what, banks: !NO_BANK.includes(p.verb), proc: !!PAIR[p.verb], where: o.where, bankSecs: nd && lastTravel ? nd.w / lastTravel.speed : null };
  }
  // the 4 s main loop can miss a short walk, so the 0.7 s overlay loop also notes where you're walking to
  function notePendWalk(status) {
    const rs = sess && sess.route; if (!rs || !rs.pend) return;
    if (status.walking && status.dest && rs.pend.walks[rs.pend.walks.length - 1] !== status.dest) rs.pend.walks.push(status.dest);
  }
  function trackRoute(status, q) {
    track.route = track.route || { endBank: { y: 0, n: 0 }, procBank: { y: 0, n: 0 }, log: [] };
    const R = track.route, rs = sess.route || (sess.route = { cur: null, pend: null, last: null });
    const cur = taskInfo(q.current);
    const finish = () => {
      const pd = rs.pend; rs.pend = null; if (!pd) return;
      const first = pd.walks[0] || null, toBank = isBankName(first);
      let used = false;
      // a bank right next to the task (under ~6 s away) gives a walk too short to see reliably: don't learn from it
      if (pd.prev.banks && (first || pd.settled) && (pd.prev.bankSecs === null || pd.prev.bankSecs >= 6)) { R.endBank[toBank ? 'y' : 'n']++; used = true; }
      if (pd.next && pd.next.proc && !pd.prev.banks && first) { R.procBank[toBank ? 'y' : 'n']++; used = true; }
      if (used) { R.log.unshift({ t: Date.now(), from: pd.prev.v, to: pd.next ? pd.next.v : null, walks: pd.walks.slice(0, 2) }); R.log = R.log.slice(0, 40); store.saveTrack(); lastQueueSig = ''; }
    };
    if (cur && (!rs.cur || rs.cur.key !== cur.key)) {   // a new current task
      if (rs.pend) finish();
      // only count a hand-over we watched live (no long gap), so idle catch-up doesn't fake a route
      if (rs.cur && (sess.lastGap || 0) <= 12) rs.pend = { prev: rs.cur, next: cur, walks: [], t: Date.now(), settled: false };
      rs.cur = cur;
    }
    if (rs.pend) {
      notePendWalk(status);
      // settled: we've seen 2 walks, or one walk ended and it wasn't a bank stop, or 20 s passed with no walk at all
      const noWalk = !rs.pend.walks.length && !status.walking && Date.now() - rs.pend.t > 20000;
      if (noWalk) rs.pend.settled = true;
      if (rs.pend.walks.length >= 2 || (!status.walking && rs.pend.walks.length === 1 && !isBankName(rs.pend.walks[0])) || noWalk || Date.now() - rs.pend.t > 15 * 60e3) finish();
      else if (!status.walking && rs.pend.walks.length === 1 && isBankName(rs.pend.walks[0]) && rs.pend.next && !rs.pend.next.proc) finish();
    }
    rs.last = status.walking ? status.dest : null;
  }

  // ---------- reroll advisor: which slot drags the plan down most ----------
  let rerollJob = 0;
  function runRerollAdvisor(slots, start, travel, base) {
    const job = ++rerollJob; reroll = null;
    if (slots.length < 3 || slots.length > 12) { reroll = []; return; }
    const res = []; let i = 0;
    const step = () => {
      if (job !== rerollJob) return;
      if (i >= slots.length) {
        reroll = res.filter(r => r.gain > 150).sort((a, b) => b.gain - a.gain).slice(0, 3);
        render(); return;
      }
      const idx = i++;
      const s = slots[idx];
      if (!s.some(o => o.lucky || o.quest)) {
        const rest = slots.filter((_, j) => j !== idx);
        const r = P.plan(rest, start, travel, base.pcfg || { slayWeight: cfg.slayWeight, keepFlaggedPct: cfg.keepFlaggedPct });
        if (r) {
          const gain = r.chosen.score - base.chosen.score;
          const picked = base.chosen.order.find(o => s.includes(o)) || s[0];
          const prevI = base.chosen.order.indexOf(picked);
          const from = prevI > 0 ? P.endOf(base.chosen.order[prevI - 1]) : start;
          const w = P.leg(travel, from, picked);
          const why = w > 0.3 * picked.secs ? `walk ${fmt(w)} for ${Math.round(picked.secs / 60)}m of work` : 'low XP for its time';
          res.push({ sig: s[0] && s[0].rowSig, hrs: (base.chosen.work + base.chosen.walk) / 3600, pos: (lastLive && lastLive[prevI] ? lastLive[prevI].pos : picked.slotNo), label: s.map(o => o.label.replace(/^\[[^\]]*\]\s*/, '')).join(' / '), gain, why, cost: picked.src.rerollCost });
        }
      }
      setTimeout(step, 0);
    };
    setTimeout(step, 50);
  }

  // ---------- main loop ----------
  function attach() { // keep the panel on the page even if the game rebuilds its layout
    const parent = document.body || document.documentElement;
    if (!host.isConnected || host.parentNode !== parent) parent.appendChild(host);
  }
  function resetPanel() {
    cfg.pos = null; cfg.collapsed = false; cfg.hudPos = null; cfg.size = null; cfg.hudScale = 1; cfg.textScale = 100; store.save();
    host.style.left = ''; host.style.top = '64px'; host.style.right = '12px';
    attach(); render(); drawHud();
  }
  function planSummary() {
    if (!lastPlan) return { ok: false, reason: lastReason || 'Waiting for your task queue…' };
    const c = lastPlan.chosen, live = lastLive || [];
    return {
      ok: true, xph: Math.round(c.xph), walk: Math.round(c.walk), from: lastPlan.start.name, focus: (cfg.focusSet || []).join(', '),
      steps: c.order.map((o, i) => {
        const L = live[i];
        return { n: i + 1, label: o.label, where: o.node.name, from: L ? L.pos : o.slotNo, pick: L ? L.o.pos : o.src.pos,
          picked: L ? !!L.o.selected : !!o.src.selected, done: L ? L.done : false, lucky: !!o.lucky, quest: !!o.quest };
      })
    };
  }
  try {
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg) return;
      if (msg.type === 'swc-getplan') { reply(planSummary()); return; }
      if (msg.type === 'swc-newver') { upNew = String(msg.v); flash('Coach ' + upNew + ' is ready. Refresh the game (F5) to use it.'); return; }
      if (msg.type === 'swc-reset') { resetPanel(); reply({ ok: true }); return; }
      if (msg.type === 'swc-show') { cfg.collapsed = false; cfg.tab = 'plan'; store.save(); render(true); flash('Follow the numbered badges on your queue: 1 = next.'); host.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 400, iterations: 2 }); }
    });
  } catch (e) { /* ignore */ }

  function afterTick(q, skills) {
    try {
      const r = runwaySecs();
      if (r !== null && cfg.runwayWarnMin > 0 && r < cfg.runwayWarnMin * 60 && r > 0) alertOnce('runway|' + q.slots.length + '|' + (q.current ? q.current.name : ''), 'Queue running low', `About ${dur(r)} of tasks left — fill your queue so you don't go idle.`, 'low');
    } catch (e) { /* ignore */ }
    try { trackCredits(q); } catch (e) { /* ignore */ }
    try { checkGoals(skills); inferQuests(q); } catch (e) { /* ignore */ }
    try { noteRecs(); trackResults(q); } catch (e) { /* ignore */ }
    try { trackScrolls(q); } catch (e) { /* ignore */ }
    try { checkFix(); } catch (e) { /* ignore */ }
    try { setTitle(); } catch (e) { /* ignore */ }
  }
  function tick() {
    attach();
    if (!DATA || !sess) return;
    const q = readQueue(); lastQueue = q;
    const skills = readSkills(); lastSkills = skills;
    const status = readStatus();
    trackKills(q.current);
    trackXP(q, skills, status);
    trackWalk(status, q);
    try { trackRoute(status, q); } catch (e) { /* ignore */ }
    try { trackTask(q, skills); } catch (e) { /* ignore */ }
    try { logOffers(q); } catch (e) { /* ignore */ }
    try { readBank(); readEquipped(); } catch (e) { /* ignore */ }
    try { noteOwned(); tickFromOwned(); } catch (e) { /* ignore */ }
    try { readDashboard(); } catch (e) { /* ignore */ }
    try { readQuestSteps(q); } catch (e) { console.warn('SWC quests', e); }
    try { trackFood(q, warmTicks > 0 && sess.lastGap > 90); } catch (e) { /* ignore */ }
    try { checkUnlocks(skills); } catch (e) { /* ignore */ }
    try {
      let cc = false;
      [q.current, ...q.slots.flat()].forEach(o => {
        const p = o && o.col && parseName(o.name);
        if (p && p.verb === 'kill') { const key = p.what.toLowerCase(), v = o.col.have + '/' + o.col.total; if (colCounts[key] !== v) { if (sess.away && sess.away.open && colCounts[key] && Number(v.split('/')[0]) > Number(colCounts[key].split('/')[0])) sess.away.col.push(`${p.what} ${colCounts[key]} → ${v}`); colCounts[key] = v; cc = true; } if (o.col.rolls && colRolls[key] !== o.col.rolls) { colRolls[key] = o.col.rolls; cc = true; } }
      });
      if (cc) store.saveCol();
      scanNewItems(); scanChat(); scanCollectionWindow(); scanTaskCollections();
    } catch (e) { /* ignore */ }
    if (q.slots.length && !q.current && !sess.raidingNow) {
      sess.idleSince = sess.idleSince || Date.now();
      if (Date.now() - sess.idleSince > 30000) alertOnce('idle|' + sess.idleSince, 'You\'re idle', 'No task is running — check the game.', 'idle');
    } else sess.idleSince = null;
    if (!q.slots.length) { lastPlan = null; lastLive = null; lastReason = q.current ? 'No queued slots to plan yet.' : 'Log in and open the game — waiting for your task queue…'; afterTick(q, skills); render(); try { drawHud(); } catch (e) { /* ignore */ } return; }

    const vigor = (skills.vigor && skills.vigor.lvl) || 1;
    const travelRaw = P.makeTravel(WORLD, vigor, cfg.speedPct); lastTravelRaw = travelRaw;
    const wf = walkFactor();   // 1.15: your measured walking speed vs the map
    const travel = wf !== 1 ? P.makeTravel(WORLD, vigor, ((1 + (cfg.speedPct || 0) / 100) * wf - 1) * 100) : travelRaw; lastTravel = travel;
    if (!tick.nuT || Date.now() - tick.nuT > 60000) { tick.nuT = Date.now(); try { nearUnlock = new Set(timeline().filter(r => r.unlock && r.unlock.eta !== null && r.unlock.eta <= 7200).map(r => r.s)); } catch (e) { /* ignore */ } }
    let start = null; // where the current task is
    if (q.current) {
      const p = parseName(q.current.name);
      if (p && p.verb === 'kill') { const mb = DATA.mob[p.what.toLowerCase()]; start = mb && P.findNode(WORLD, mb.node); }
      else start = P.findNode(WORLD, q.current.where);
    }
    start = start || P.findNode(WORLD, 'Duneridge Bank');

    // you clicked a different option in the game's queue: treat it as your pick for that slot
    const selNow = {};
    q.slots.forEach(sl => { const sel = sl.find(o => o.selected); if (sel) selNow[sl[0].rowSig] = optKey(sel); });
    if (lastSel && cfg.followClicks !== false) for (const [sg, ok] of Object.entries(selNow)) {
      if (lastSel[sg] === undefined || lastSel[sg] === ok) continue;
      // 1.19: whatever you click in the game's queue is the pick for that row from now on (even when it matches the
      // plan), so a later re-plan never swaps it out. Tap it on the Plan tab / quick-pick box to hand it back.
      cfg.locks = cfg.locks || {}; if (cfg.locks[sg] === ok) continue; cfg.locks[sg] = ok; store.save();
      const nm = (q.slots.flat().find(o => optKey(o) === ok) || {}).name;
      if (nm) flash(`Using your pick: ${nm.replace(/^(\[[^\]]*\]\s*)+/, '')} — plan re-ordered around it`);
    }
    lastSel = selNow;
    // re-plan only when the SET of slots changes (moving slots around or picking options doesn't re-plan)
    const curP = q.current && parseName(q.current.name);
    const dsc = dash.scrolls && Date.now() - dash.scrolls.t < 6 * 3600e3 ? dash.scrolls.count : null;
    const scrollCount = dsc !== null ? dsc + (curP && curP.verb === 'bard' ? 1 : 0) : (curP && curP.verb === 'bard' ? 1 : curP && curP.verb === 'discover' ? 0 : (cfg.scrollHeld ? 1 : 0));
    const hasScroll = scrollCount > 0;
    const lvSig = Object.fromEntries(Object.entries(skills).map(([s, v]) => [s, v.lvl]));
    const mobSig = Object.fromEntries(Object.entries(mobStats).filter(([, m]) => allKills(m) >= 10).map(([n, m]) => [n, Math.round(m.secs / Math.max(1, m.kills)), m.lk ? Math.round(m.lk.secs / Math.max(1, m.lk.kills)) : 0]).map(([n, a, b]) => [n, a + '/' + b]));
    const sig = JSON.stringify([q.slots.map(s => s[0].rowSig + '#' + s.map(o => (o.quests || []).map(e => e.k + e.n + (e.future ? 'f' : '')).join(',') + (o.col ? o.col.have : '')).join('')).sort(), start.name, JSON.stringify(questPtrFor(q)), lvSig, mobSig,
      cfg.questFocus || '', cfg.questFocusBoost,
      cfg.slayWeight, (cfg.focusSet || []).join(','), cfg.focusWeight, cfg.nonFocusWeight, cfg.collectionValue, cfg.keepFlaggedPct, cfg.speedPct, Math.round(cfg.secPerHp * 20), cfg.combat !== false, scrollCount, scrolls ? JSON.stringify(scrolls.held) : '', cfg.invSlots, (dash.queue ? Object.entries(dash.queue).filter(([, v]) => v.out).map(([q2]) => q2).join(',') : ''), JSON.stringify(cfg.locks || {}), (() => { const f = bankFoodTotal(); return f === null ? null : f < cfg.foodMin; })(),
      (cfg.slayPair || []).join('+'), cfg.pairBoost, cfg.focusTierFocus, cfg.discoverNeedsScroll !== false, cfg.scrollMax, cfg.tierFocus, cfg.useCalib !== false, cfg.useWalkCalib !== false, cfg.exactXp !== false, calib.sig, cfg.unlockNudge !== false ? [...nearUnlock].sort().join(',') : '', bank.t ? Math.floor(bank.t / 300000) : 0, Math.round((bankFoodTotal() || 0) / 25), (() => { const b = bankModel(); return [b.end, b.proc]; })(), q.slots.filter(sl => sl[0].parked).map(sl => sl[0].rowSig).sort().join('|'), cfg.parking !== false, cfg.luckyMinTier, cfg.gameNumbers !== false, dash.queue ? Object.entries(dash.queue).map(([k2, v]) => k2 + ':' + (v.secs || 0) + ':' + (v.xp || 0)).sort().join(',') : '']);
    if (sig !== lastQueueSig) {
      const prevRows = lastQueueSig ? JSON.parse(lastQueueSig)[0] : null;
      lastQueueSig = sig;
      gameF = {};
      if (dash.queue && Date.now() - dash.t < 6 * 3600e3) {
        const smp = {};
        [q.current, ...q.slots.flat()].filter(o => o && o.selected && !o.lucky).forEach(o => {
          const p = parseName(o.name); if (!p) return;
          const g = dash.queue[`${p.verb}|${p.what.toLowerCase()}|${p.qty}`]; if (!g) return;
          const po = toPlanOption(o, skills, travel, false, true); if (!po) return;
          const s2 = smp[p.verb] = smp[p.verb] || { t: [], x: [] };
          if (g.secs > 0 && po.secs > 0) s2.t.push(g.secs / po.secs);
          if (p.verb !== 'kill' && g.xp > 0 && po.xp > 0) s2.x.push(g.xp / po.xp);
        });
        const med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return Math.min(3, Math.max(0.33, b[b.length >> 1])); };
        for (const [v, s2] of Object.entries(smp)) gameF[v] = { t: med(s2.t), x: med(s2.x) };
      }
      const allSlots = q.slots.map((opts, i) => opts.map(o => { const po = toPlanOption(o, skills, travel); if (po) { po.slotNo = i + 1; po.parked = !!o.parked; } return po; }).filter(Boolean)).filter(s => s.length);
      const questPtr = questPtrFor(q), haveSteps = new Set();
      allSlots.forEach(sl => { if (!sl[0].parked) sl.forEach(x => (x.qs || []).forEach(e => haveSteps.add(e.k + '#' + e.n))); });
      allSlots.forEach(sl => sl.forEach(x => applyQuestFocus(x, questPtr, haveSteps)));   // 1.22.1
      const live = new Set(q.slots.map(s => s[0].rowSig));
      if (cfg.locks) for (const k2 of Object.keys(cfg.locks)) if (!live.has(k2) && !(q.current && q.current.rowSig === k2)) delete cfg.locks[k2];   // slot is gone: forget its lock
      // 1.18: parking. A row whose quest step can't be reached in this queue (e.g. you're on step 1 and it's step 5)
      // should go below the New Tasks bar; a parked row whose step is now reachable should come back up.
      const park = parkPlan(allSlots, questPtr, q.current);
      lastPark = park;
      const slots = park.run;
      const stepsIn = new Set(slots.flatMap(sl => sl.flatMap(x => (x.qs || []).map(e => e.k + '#' + e.n))));
      const stepCounts = e => {
        if (e.off) return false; const c = questPtr[e.k]; if (c === undefined) return !e.future; if (e.n < c) return false;
        for (let i = c; i < e.n; i++) if (!stepsIn.has(e.k + '#' + i)) return false; return true;
      };
      const mkPlanSlots = () => slots.map(sl => {
        const want = sl[0] && (cfg.locks || {})[sl[0].rowSig]; const pick = want && sl.find(x => optKey(x.src) === want);
        if (pick) return [pick];
        const al = sl.filter(x => x.autoLucky).sort((a, b) => b.wxp - a.wxp)[0];   // 1.17: always take a lucky task near your best tier
        if (al) return [al];
        // 2.1.1: a task worth nothing (a monster 10+ levels under you, no food, combat off) could win a row just because it's
        // short: less time in the queue, so a higher average. Leave those out whenever the row has something worth doing.
        const keepQ = x => (x.qs || []).some(stepCounts);   // the step you're on, or one that follows on in this queue
        const worth = sl.filter(x => !x.low || keepQ(x));
        return dropPoor(worth.length && worth.some(x => !x.low) ? worth : sl, slots, travel, sim.food, keepQ);
      });
      const sim = buildSim(q, slots, skills, travel);
      const planSlots = mkPlanSlots();
      const pcfg = { slayWeight: cfg.slayWeight, keepFlaggedPct: cfg.keepFlaggedPct, hasScroll, scrollCount, scr: scPlan(q.current), questPtr, discoverNeedsScroll: cfg.discoverNeedsScroll !== false, scrollMax: cfg.scrollMax, stock: sim.stock, food: sim.food };
      const r = P.plan(planSlots, start, travel, pcfg);
      lastSlots = slots;
      lastPlan = r ? { ...r, travel, start, vigor, pcfg } : null;
      markSim(slots, lastPlan);
      markQuests(slots, lastPlan, questPtr);
      lastLive = assign(lastPlan, q);
      if (lastPlan) {
        runRerollAdvisor(slots, start, travel, lastPlan);
        runRerollEV(slots, planSlots, start, travel, lastPlan, pcfg);
        slots.forEach(s => s.forEach(o => {
          if (o.lucky) alertOnce('lucky|' + o.label, 'Lucky task', `${o.label} @ ${o.node.name} (position ${o.slotNo})`);
          if (o.quest) alertOnce('quest|' + o.label + '|' + o.qk + o.qn, 'Quest step ready', `${questText(o)}: ${o.label}`);
        }));
        const newRows = JSON.parse(sig)[0];
        const gotNewSlot = prevRows && newRows.some(x => !prevRows.includes(x));
        const fine = (lastLive || []).every(m => m && m.done);
        const first = lastPlan.chosen.order[0];
        if (gotNewSlot && !fine) alertOnce('plan|' + lastPlan.chosen.order.map(o => o.label).join('>'), 'Queue plan updated', `Next up: ${first.label} @ ${first.node.name}. Click here, then follow the numbered badges on your queue.`);
      }
    } else {
      lastLive = assign(lastPlan, q);
    }
    if (q.current && lastPlan && lastLive) {
      const p = parseName(q.current.name); const done = num(q.current.qtyNow || '');
      if (p && p.qty && Number.isFinite(done) && done / p.qty >= 0.9) {
        const nxt = lastPlan.chosen.order[0];
        if (!(lastLive[0] && lastLive[0].done)) alertOnce('almost|' + q.current.name, 'Task almost done', `Set up next: ${nxt.label} @ ${nxt.node.name}`);
      }
      q.slots.forEach(s => s.forEach(o => { if (o.selected && o.mat && o.mat.color) alertOnce('mat|' + o.name + '|' + o.mat.text, 'Low materials', `${o.name}: ${o.mat.text}`); }));
    }
    try { if (lastPlan && q.slots.length) checkLucky(lastSlots, checkExtender(q)); } catch (e) { /* ignore */ }
    afterTick(q, skills);
    render();
    try { drawHud(); } catch (e) { /* ignore */ }
  }

  async function init() {
    const saved = (await store.load('swCoach')) || {};
    if (!saved.v || saved.v < 2) { saved.slayWeight = 1.2; saved.showBadges = true; }
    const fixLevelBug = (saved.v || 0) < 6;
    const fixBankRead = (saved.v || 0) < 9;
    const fixXpBaseline = (saved.v || 0) < 10;
    if ((saved.v || 0) < 8) { saved.focusSet = saved.focus ? [saved.focus] : []; delete saved.focus; saved.focusWeight = 1.15; }   // 1.9: several focus skills, +15% each
    if ((saved.v || 0) < 11) { saved.focusWeight = 1; saved.nonFocusWeight = 0.8; }   // 1.9.8: non-focus skills −20% instead of focus +15%
    if ((saved.v || 0) < 12) { if (!saved.invSlots || saved.invSlots === 28) saved.invSlots = 36; if (saved.luckyTiers === undefined) saved.luckyTiers = 3; }
    if ((saved.v || 0) < 13) { if (saved.tierFocus === undefined) saved.tierFocus = 5; if (saved.luckyTiers === undefined) saved.luckyTiers = 3; if (!saved.invSlots || saved.invSlots === 28) saved.invSlots = 36; }   // 1.19   // 1.17: 36 items per trip; lucky rule
    if ((saved.v || 0) < 14) { if (saved.nonFocusWeight === undefined || Math.abs(saved.nonFocusWeight - 0.8) < 1e-9) saved.nonFocusWeight = 0.6; if (saved.focusTierFocus === undefined) saved.focusTierFocus = 15; if (saved.discoverNeedsScroll === undefined) saved.discoverNeedsScroll = true; }   // 1.20
    const hadCfg = !!saved.v;   // 1.21: an existing install's settings win over a brand-new install's defaults in Chrome sync
    saved.v = 14;
    cfg = { ...DEFAULTS, ...saved };
    store.save();
    mobStats = (await store.load('swMobs')) || {};
    log = (await store.load('swLog')) || [];
    col = (await store.load('swCol')) || {};
    colCounts = (await store.load('swColCounts')) || {};
    colRolls = (await store.load('swColRolls')) || {};
    colSrc = (await store.load('swColSrc')) || {};
    questsDone = (await store.load('swQuests')) || {};
    qMem = (await store.load('swQStep')) || {};
    food = (await store.load('swFood')) || food; food.all = food.all || {}; food.byMob = food.byMob || {};
    bank = (await store.load('swBank')) || bank;
    dash = { ...dash, ...((await store.load('swDash')) || {}) };
    track = (await store.load('swTrack')) || track; track.tasks = track.tasks || []; track.walks = track.walks || [];
    offers = (await store.load('swOffers')) || offers; offers.list = offers.list || []; offers.seen = offers.seen || [];
    peers = (await store.load('swPeers')) || {};
    devId = await store.load('swDev'); if (!devId) { devId = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); set({ swDev: devId }); }
    syncCfgT = await store.load('swSyncCfgT'); if (syncCfgT === undefined || syncCfgT === null) { syncCfgT = hadCfg ? 1 : 0; set({ swSyncCfgT: syncCfgT }); }
    luckySeen = (await store.load('swLucky')) || {}; extSeen = (await store.load('swExt')) || {};
    owned = (await store.load('swOwned')) || {}; colOff = (await store.load('swColOff')) || {}; tipLog = (await store.load('swTips')) || [];
    cloud = { ...cloud, ...((await store.load('swCloud')) || {}) }; cfgSig = JSON.stringify(sharedCfg());
    try { splitLucky(); } catch (e) { /* ignore */ }
    computeCalib();
    if (fixBankRead) { bank.items = {}; bank.equipped = {}; bank.start = null; store.saveBank(); }   // 1.7 could count icons that weren't in the bank
    let old = await store.load('swSession');
    if (fixLevelBug) { old = null; mobStats = {}; }
    const bogus = e => e && e.xp > 20000 && e.xp / Math.max(600, e.active || 0) * 3600 > 60000;
    if (fixXpBaseline) {
      const n0 = log.length; log = log.filter(e => !bogus(e)); if (log.length !== n0) store.saveLog();
      if (old && old.started && bogus({ xp: sum(old.gained || {}), active: sum(old.active || {}) })) { old.gained = {}; old.away = null; old.prev = {}; }
    }  // earlier versions over-counted XP on level-ups: start clean
    const placeholderPrev = pv => { const v = Object.values(pv || {}).filter(x => x && x.xp !== null); return v.length < 5 || v.filter(x => x.lvl <= 1 && !x.xp).length > v.length / 2; };
    if (old && old.started && placeholderPrev(old.prev)) old.prev = {};
    if (old && old.started) awayBase = { t: old.lastSeen || old.lastT || Date.now(), prev: old.prev || {}, credits: old.credLast, bank: Object.keys(bank.items || {}).length ? { ...bank.items } : null, food: { ...(old.foodQty || {}) } };
    if (old && old.started) {
      sess = { ...newSession(), ...old, lastT: Date.now(), prev: {}, walk: null, cur: null, killRef: null };
      if (sess.away && sess.away.open && Date.now() - sess.away.t1 > 6 * 3600e3) sess.away.open = false;   // old report: drop it
      sess.walkSecs = sess.walkSecs || 0; sess.idleSecs = sess.idleSecs || 0; sess.lvl0 = sess.lvl0 || {}; sess.lvlNow = sess.lvlNow || {};
      if (Date.now() - (old.lastSeen || old.lastT || 0) > 2 * 3600 * 1000) { archiveSession(); sess = newSession(); sess.credLast = old.credLast; }
      sess.foodQty = {}; sess.foodBankQty = {};   // re-baseline food each page load (away food is worked out separately)  // away 2h+ = new session
    } else sess = newSession();
    if (cfg.pos && cfg.pos.left) {
      const L = Math.min(Math.max(0, parseInt(cfg.pos.left, 10) || 0), window.innerWidth - 120);
      const T = Math.min(Math.max(0, parseInt(cfg.pos.top, 10) || 0), window.innerHeight - 40);
      host.style.left = L + 'px'; host.style.top = T + 'px'; host.style.right = 'auto';
    }
    if (cfg.hudPos && (cfg.hudPos.left > window.innerWidth - 60 || cfg.hudPos.top > window.innerHeight - 30)) cfg.hudPos = null;
    attach();
    render();
    DATA = await loadData();
    tick();
    setInterval(tick, 4000);
    // 2.1: cloud. Reads the other devices soon after opening, then checks once a minute whether a sync is due.
    setTimeout(() => cloudSync(), 6000);
    setInterval(() => { if (cloudOn() && (Date.now() > cst.next || (cst.dirty && cst.ok !== false && Date.now() - cloud.lastPush > (MOBILE ? 60e3 : 5 * 60e3)))) cloudSync(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (MOBILE && document.hidden) cloudSync(); });
    // 1.21: Chrome sync — pull now, then whenever another computer pushes
    pullSync();
    try { chrome.storage.onChanged.addListener((ch, area) => { if (area === 'sync' && ch.swSyncN !== undefined || (area === 'sync' && Object.keys(ch).some(k2 => k2.startsWith('swSync')))) { clearTimeout(pullSync._t); pullSync._t = setTimeout(pullSync, 1500); } }); } catch (e) { /* ignore */ }
    try { chrome.runtime.sendMessage({ type: 'swc-alive', v: chrome.runtime.getManifest().version }); } catch (e) { /* ignore */ }
    askUpdates(); setInterval(askUpdates2, 30 * 60e3);
    try { chrome.runtime.sendMessage({ type: 'swc-checkupdate' }); } catch (e) { /* ignore */ }   // 1.18: newer files in the folder? reload
    // 1.20: picking 1st / 2nd / 3rd in the game's own queue IS the pick — no need to tap it again on the overlay.
    // Only listens (passive); the click still goes to the game untouched.
    document.addEventListener('click', e => { try {
      if (cfg.followClicks === false || !e.isTrusted) return;
      const el = e.target && e.target.closest && e.target.closest('.icon-option');
      if (!el || host.contains(el) || !el.closest('.uq-icon-container')) return;
      const o0 = readOption(el); if (!o0) return;
      const ok = optKey(o0);
      const lock = () => {
        // the game may redraw the row after the click, so find it by the option's name (prefer the same element)
        const q1 = readQueue();
        const sl = q1.slots.find(s2 => s2.some(o => o.el === el)) || q1.slots.find(s2 => s2.some(o => optKey(o) === ok && o.selected)) || q1.slots.find(s2 => s2.some(o => optKey(o) === ok));
        if (!sl) return;   // current task row: nothing to pick
        const o = sl.find(x => optKey(x) === ok), sg = sl[0].rowSig;
        cfg.locks = cfg.locks || {}; if (cfg.locks[sg] === ok) return;
        cfg.locks[sg] = ok; store.save(); lastSel = null;
        flash(`Using your pick: ${o.name.replace(/^(\[[^\]]*\]\s*)+/, '')} — plan re-ordered around it`);
        tick();
      };
      setTimeout(lock, 250); setTimeout(lock, 900);
    } catch (err) { /* ignore */ } }, { capture: true, passive: true });
    setInterval(() => { try {
      const q0 = readQueue();
      // 1.19: you picked a different option in the game's queue: act on it within a second, not on the next 4 s tick
      const selSig = q0.slots.map(sl => sl[0].rowSig + '=' + ((sl.find(o => o.selected) || {}).name || '')).join('|');
      if (fastSel !== null && selSig !== fastSel && sess) { fastSel = selSig; tick(); }
      fastSel = selSig;
      if (sess && sess.route && sess.route.cur) { const st = readStatus(); if (q0.current && optKey(q0.current) !== sess.route.cur.key) trackRoute(st, q0); else notePendWalk(st); }
    } catch (e) { /* ignore */ } try { drawBadges(); drawHud(); } catch (e) { if (!window.__swcErr) { window.__swcErr = 1; console.warn('SWC', e); } } }, 700);
  }
  init();
})();


})();
