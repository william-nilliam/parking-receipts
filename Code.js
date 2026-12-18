function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Parking Records')
      .addItem('Map Parking Data', 'showImportDialog')
      .addToUi();
}

function showImportDialog() {
  const template = HtmlService.createTemplateFromFile('ImportDialog');
  template.timeZone = Session.getScriptTimeZone();
  template.currentYear = Utilities.formatDate(new Date(), template.timeZone, 'yyyy');
  template.sheets = SpreadsheetApp.getActiveSpreadsheet().getSheets()
    .filter(sheet => sheet.getType() === SpreadsheetApp.SheetType.GRID)
    .map(sheet => ({ id: sheet.getSheetId(), name: sheet.getName() }));
  const dialog = template.evaluate().setWidth(380).setHeight(440);
  SpreadsheetApp.getUi().showModalDialog(dialog, 'Import parking receipts');
}

function getParkingData(selection) {
  const { from, through } = getImportDates_(selection);
  const { sheetId } = selection;
  const createNewSheet = sheetId === 'new';
  if (!createNewSheet && (
    typeof sheetId !== 'string' || !/^\d+$/.test(sheetId) || !Number.isSafeInteger(Number(sheetId))
  )) {
    throw new Error('Choose a destination sheet.');
  }

  const timeZone = Session.getScriptTimeZone();
  const query = 'subject:"Parking Receipt - ParkChicago"';
  const pageSize = 200;
  const rows = [];

  for (let offset = 0; ; offset += pageSize) {
    const threads = GmailApp.search(query, offset, pageSize);
    for (const thread of threads) {
      for (const message of thread.getMessages()) {
        const date = Utilities.formatDate(message.getDate(), timeZone, 'yyyy-MM-dd');
        if (date >= from && date <= through) {
          const receipt = parseMessage(message.getBody());
          console.log(receipt);
          rows.push([receipt.start, receipt.end, receipt.zone, receipt.location, receipt.total]);
        }
      }
    }
    if (threads.length < pageSize) {
      break;
    }
  }

  if (rows.length === 0) {
    return { count: 0 };
  }

  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const lock = LockService.getDocumentLock();
  lock.waitLock(30000);
  try {
    const sheet = createNewSheet ? createParkingSheet_(spreadsheet) : spreadsheet.getSheetById(Number(sheetId));
    if (!sheet || sheet.getType() !== SpreadsheetApp.SheetType.GRID) {
      throw new Error('The destination sheet is unavailable. Reopen the dialog to choose another sheet.');
    }

    const headers = ['Start', 'End', 'Zone Number', 'Location', 'Total Fee'];
    const values = createNewSheet ? [headers, ...rows] : rows;
    const lastRow = sheet.getLastRow();
    const maxRows = sheet.getMaxRows();
    const maxColumns = sheet.getMaxColumns();
    const extraRows = lastRow + values.length - maxRows;
    if (extraRows > 0) {
      sheet.insertRowsAfter(maxRows, extraRows);
    }
    if (maxColumns < headers.length) {
      sheet.insertColumnsAfter(maxColumns, headers.length - maxColumns);
    }
    sheet.getRange(lastRow + 1, 1, values.length, headers.length).setValues(values);
    SpreadsheetApp.flush();
    return { count: rows.length, sheetId: sheet.getSheetId(), sheetName: sheet.getName() };
  } finally {
    lock.releaseLock();
  }
}

function createParkingSheet_(spreadsheet) {
  const sheets = spreadsheet.getSheets();
  const names = new Set(sheets.map(sheet => sheet.getName().toLowerCase()));
  const baseName = 'Parking Data';
  let name = baseName;
  for (let number = 2; names.has(name.toLowerCase()); number++) {
    name = `${baseName} ${number}`;
  }
  return spreadsheet.insertSheet(name, sheets.length);
}

function getImportDates_(selection) {
  if (selection?.mode === 'year') {
    const { year } = selection;
    if (typeof year !== 'string' || !/^(?!0000)\d{4}$/.test(year)) {
      throw new Error('Enter a valid four-digit calendar year.');
    }
    return { from: `${year}-01-01`, through: `${year}-12-31` };
  }
  if (selection?.mode !== 'range') {
    throw new Error('Choose a calendar year or a custom date range.');
  }
  const { from, through } = selection;
  if (!isCalendarDate_(from) || !isCalendarDate_(through) || from > through) {
    throw new Error('Enter valid dates with From on or before Through.');
  }
  return { from, through };
}

function isCalendarDate_(value) {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseMessage(body) {
  let parsePointer = 0;
  let parkingData = {};

  parkingData.zone = body.substr(body.indexOf("Zone Number: ") + 13, 6); //

  parsePointer = body.indexOf("Zone Name: ") + 11;
  parkingData.location = body.substr(parsePointer, (body.indexOf("<", parsePointer) - parsePointer));

  parsePointer = body.indexOf("Start: ") + 7;
  parkingData.start = new Date(body.substr(parsePointer, 26));

  parsePointer = body.indexOf("End: ") + 5;
  parkingData.end = new Date(body.substr(parsePointer, 26));

  parsePointer = body.indexOf("Total Fee: ") + 11;
  parkingData.total = body.substr(parsePointer, (body.indexOf("<", parsePointer) - parsePointer));

  return parkingData;
}

function ParkingData(start, end, zone, location, total) {
  this.start = start;
  this.end = end;
  this.zone = zone;
  this.location = location;
  this.total = total;
}
