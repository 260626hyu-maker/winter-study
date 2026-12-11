// 겨울공부 위젯 동기화 서버 (개인 구글 계정의 Apps Script)
// 웹앱이 오늘 요약을 POST로 보내면 저장하고, Scriptable 위젯이 GET으로 읽어 간다.
//
// 설치
// 1) script.google.com → 새 프로젝트 → 이 코드를 붙여 넣기
// 2) 아래 TOKEN 자리에 웹앱 [설정 → 동기화 비밀 키]와 같은 값을 넣고, 함수 목록에서 setup 실행 (권한 허용)
// 3) 배포 → 새 배포 → 유형: 웹 앱 / 실행: 나 / 액세스 권한: 모든 사용자 → 배포
// 4) 나온 웹 앱 URL(…/exec)을 웹앱 설정과 Scriptable 스크립트에 붙여 넣기

const PROP = PropertiesService.getScriptProperties();

function setup() {
  PROP.setProperty('TOKEN', '여기에_비밀키');
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (!body.token || body.token !== PROP.getProperty('TOKEN')) return json_({ ok: false, error: 'token' });
    PROP.setProperty('SUMMARY', JSON.stringify(body.summary || {}));
    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doGet(e) {
  if (!e.parameter.token || e.parameter.token !== PROP.getProperty('TOKEN')) return json_({ ok: false, error: 'token' });
  const s = PROP.getProperty('SUMMARY');
  return ContentService.createTextOutput(s || '{}').setMimeType(ContentService.MimeType.JSON);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
