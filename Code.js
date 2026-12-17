function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Parking Records')
      .addItem('Map Parking Data', 'getParkingData')
      .addToUi();
}

function getParkingData() {

  //get threads from 2024 that correspond to 'subject:parking receipt - park chicago'

  let searchYear = 2025;
  var gThreads = GmailApp.search('subject:"Parking Receipt - ParkChicago"', 0, 200);

  var messages = [];

  for(let t = 0; t < gThreads.length; t++) {
    let msgs = gThreads[t].getMessages();

    for(let m = 0; m < msgs.length; m++) {
      if(msgs[m].getDate().getFullYear() == searchYear) {
        messages.push(parseMsg(msgs[m].getBody()));
        console.log(messages[messages.length - 1]);
      } else if (msgs[m].getDate().getFullYear() < searchYear) {
        t = gThreads.length //terminate loop
      }
    }
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Parking Data");
  var currentRow = sheet.getLastRow() + 1;

  for(let i = 0; i < messages.length; i++) {
    sheet.getRange(currentRow, 1).setValue(messages[i].start);

    sheet.getRange(currentRow, 2).setValue(messages[i].end);

    sheet.getRange(currentRow, 3).setValue(messages[i].zone);

    sheet.getRange(currentRow, 4).setValue(messages[i].location);

    sheet.getRange(currentRow, 5).setValue(messages[i].total);

    currentRow++;
  }

}

function parseMsg(body) {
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