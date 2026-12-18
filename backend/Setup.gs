// 최초 1회 설정: Drive 폴더(+inbox)·시트를 만들고 스크립트 속성에 저장한다. 비밀값은 저장소에 없다.
// CLIENT_ID, ADMINS(쉼표 이메일)는 스크립트 속성에 미리 있어야 한다(scripts/deploy.sh가 로컬 Local.gs로 넣어 준다).
function setup(){
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('CLIENT_ID') || !p.getProperty('ADMINS')) throw new Error('CLIENT_ID, ADMINS 속성이 필요합니다');
  if (!p.getProperty('FOLDER_ID')){
    var f = DriveApp.createFolder('성도교제 앨범(비공개)');
    f.createFolder('inbox');
    p.setProperty('FOLDER_ID', f.getId());
  }
  if (!p.getProperty('SHEET_ID')){
    var s = SpreadsheetApp.create('성도교제 앨범 데이터(비공개)');
    p.setProperty('SHEET_ID', s.getId());
  }
  Object.keys(SHEETS).forEach(function(n){ sheet_(n); });
  var d = SpreadsheetApp.openById(p.getProperty('SHEET_ID')).getSheetByName('Sheet1') || SpreadsheetApp.openById(p.getProperty('SHEET_ID')).getSheetByName('시트1');
  if (d) SpreadsheetApp.openById(p.getProperty('SHEET_ID')).deleteSheet(d);
  if (!ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='syncInbox';}))
    ScriptApp.newTrigger('syncInbox').timeBased().everyHours(1).create();
  return 'ok';
}
