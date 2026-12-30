const REPORT_SHEET = 'RoadReports';
const REPORT_HEADERS = ['id', 'report_type', 'note', 'latitude', 'longitude', 'road_name', 'created_at', 'expires_at', 'device', 'status'];

function reportSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = book.getSheetByName(REPORT_SHEET);
  if (!sheet) sheet = book.insertSheet(REPORT_SHEET);
  if (sheet.getLastRow() === 0) sheet.appendRow(REPORT_HEADERS);
  return sheet;
}

function output(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function safeCell(value) {
  const text = String(value || '');
  return /^[=+@-]/.test(text) ? "'" + text : text;
}

function doGet() {
  const sheet = reportSheet();
  if (sheet.getLastRow() < 2) return output([]);
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, REPORT_HEADERS.length).getValues();
  const now = Date.now();
  return output(rows.filter(row => row[9] === 'active' && new Date(row[7]).getTime() > now).map(row => ({
    id: String(row[0]), report_type: String(row[1]), note: String(row[2]), latitude: Number(row[3]), longitude: Number(row[4]),
    road_name: String(row[5]), created_at: new Date(row[6]).toISOString(), expires_at: new Date(row[7]).toISOString(), device: String(row[8]),
  })));
}

function doPost(event) {
  const payload = JSON.parse(event.postData.contents || '{}');
  const sheet = reportSheet();
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (payload.event === 'road_report' && payload.report) {
      const report = payload.report;
      sheet.appendRow([safeCell(report.id), safeCell(report.report_type), safeCell(report.note), report.latitude, report.longitude, safeCell(report.road_name), report.created_at, report.expires_at, safeCell(report.device), 'active']);
      return output({ ok: true });
    }
    if (payload.event === 'resolve_report' && typeof payload.id === 'string') {
      if (sheet.getLastRow() > 1) {
        const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
        const index = ids.findIndex(row => row[0] === payload.id);
        if (index >= 0) sheet.getRange(index + 2, 10).setValue('resolved');
      }
      return output({ ok: true });
    }
    return output({ error: 'Unsupported event' });
  } finally {
    lock.releaseLock();
  }
}
