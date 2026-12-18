# parking-receipts

`parking-receipts` turns ParkChicago receipt emails into a parking expense log in Google Sheets. It saves users from retyping the start and end times, zone number, location, and fee from each receipt.

## How it works

The importer lives in [`Code.js`](Code.js) and runs as a Google Apps Script bound to a single spreadsheet.

1. `onOpen` adds **Parking Records → Map Parking Data** when an editor opens the spreadsheet.
2. The menu opens [`ImportDialog.html`](ImportDialog.html). Choose a calendar year, which defaults to the current year, or enter **From** and **Through** dates. Both dates are included and use the email date in the Apps Script project’s time zone.
3. `getParkingData` searches the editor’s Gmail for `subject:"Parking Receipt - ParkChicago"` page by page and filters the messages by date. `parseMessage` extracts five fields from each HTML body. The importer writes them to columns A–E in the destination sheet.

The destination defaults to **Create a new sheet**. When receipts are found, the importer creates `Parking Data` (or `Parking Data 2`, `Parking Data 3`, and so on) with column headers. Choose an existing sheet to append below its last populated row.

## Setup and deployment

1. Use a Google account with edit access to the target spreadsheet and ParkChicago receipts in Gmail.
2. From the spreadsheet, open **Extensions → Apps Script**. Paste `Code.js` into a script file. Add an HTML file named `ImportDialog` and paste in `ImportDialog.html`. Save the project, use the V8 runtime, and set the Apps Script and spreadsheet time zones to `America/Chicago` for Chicago-local filtering and display. [Bound scripts](https://developers.google.com/apps-script/guides/bound) · [Apps Script project settings](https://developers.google.com/apps-script/guides/projects) · [Script and spreadsheet time zones](https://developers.google.com/apps-script/reference/base/session#getScriptTimeZone())
3. Reload the spreadsheet and select **Parking Records → Map Parking Data**. Grant Gmail and Sheets access when prompted on first use. Choose the import period and destination, then select **Import**. The dialog shows how many receipts were added and where. [Google Apps Script authorization](https://developers.google.com/apps-script/guides/services/authorization)

Saving the bound script is sufficient to run it from the menu. There is no separate versioned deployment or installable trigger to configure. Each spreadsheet needs its own bound copy. [Bound scripts](https://developers.google.com/apps-script/guides/bound) · [Apps Script deployments](https://developers.google.com/apps-script/concepts/deployments)

## Google services and OAuth scopes

The script uses the built-in `GmailApp` and `SpreadsheetApp` services. The default Apps Script Cloud project is sufficient. Setup requires no manual enablement of the Gmail API, Sheets API, or Apps Script API, and no advanced services or API keys. [Google’s guide to advanced services](https://developers.google.com/apps-script/guides/services/advanced)

| Service | OAuth scope | Purpose |
| --- | --- | --- |
| Gmail | `https://mail.google.com/` | `GmailApp` requires full mailbox access. The importer uses it to search threads and read message dates and bodies. [GmailApp reference](https://developers.google.com/apps-script/reference/gmail/gmail-app) |
| Google Sheets | `https://www.googleapis.com/auth/spreadsheets` | Read and write spreadsheet data. `https://www.googleapis.com/auth/spreadsheets.currentonly` is sufficient if you explicitly limit the Sheets scope to the bound file. [SpreadsheetApp reference](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Range reference](https://developers.google.com/apps-script/reference/spreadsheet/range#setValue(Object)) |

Apps Script detects scopes from the code by default. Check **Overview → Project OAuth Scopes** to see what the project requests. To limit Sheets access explicitly, set `oauthScopes` in `appsscript.json` to the Gmail scope and the `spreadsheets.currentonly` scope above. [Google’s OAuth scope guide](https://developers.google.com/apps-script/concepts/scopes)

## Example

An import for calendar year `2025` includes this fictional email with the subject `Parking Receipt - ParkChicago` and a message date of February 14, 2025. Its HTML body contains the following excerpt.

```html
<div>Zone Number: 123456</div>
<div>Zone Name: Example Block</div>
<div>Start: 14 Feb 2025 09:15:00 -0600</div>
<div>End: 14 Feb 2025 10:15:00 -0600</div>
<div>Total Fee: $4.50</div>
```

The resulting row is shown in Chicago local time. The script writes the start and end as date values and passes the other fields to Sheets as strings.

| A · Start | B · End | C · Zone Number | D · Location | E · Total Fee |
| --- | --- | --- | --- | --- |
| 2025-02-14 09:15 | 2025-02-14 10:15 | 123456 | Example Block | $4.50 |

## Current limitations

- The Gmail query matches threads. Within each thread the script checks message dates only, so replies or other non-receipt messages can reach the parser.
- The importer scans matching threads across all years. Large mailboxes can reach the Apps Script execution limit.
- The parser expects exact ParkChicago labels, a six-character zone number, and 26-character timestamps. Missing fields or changes to the receipt HTML can produce incorrect values or an import error.
- Rerunning the import can append duplicate rows. The script logs parsed receipt fields in Apps Script execution logs.
