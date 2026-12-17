# parking-receipts

`parking-receipts` turns ParkChicago receipt emails into a parking expense log in Google Sheets. It saves users from retyping the start and end times, zone number, location, and fee from each receipt.

## How it works

The importer lives in [`Code.js`](Code.js) and runs as a Google Apps Script bound to a single spreadsheet.

1. `onOpen` adds **Parking Records → Map Parking Data** when an editor opens the spreadsheet.
2. `getParkingData` runs when an editor selects that menu item. It uses `GmailApp` to search the editor’s Gmail for `subject:"Parking Receipt - ParkChicago"` and selects messages by their email date. `searchYear` defaults to `2025`.
3. `parseMsg` extracts five fields from the HTML body. `getParkingData` uses `SpreadsheetApp` to append them after the last populated row in the `Parking Data` tab, in columns A–E.

## Setup and deployment

1. Use a Google account with edit access to the target spreadsheet and ParkChicago receipts in Gmail. Create a tab named `Parking Data`. Add `Start`, `End`, `Zone Number`, `Location`, and `Total Fee` in A1–E1 if you want headers.
2. From the spreadsheet, open **Extensions → Apps Script**. Paste the contents of `Code.js` into the script editor and save. Use the V8 runtime and set the Apps Script and spreadsheet time zones to `America/Chicago` for Chicago-local filtering and display. Change `searchYear` in the script if you want a different email year. [Bound scripts](https://developers.google.com/apps-script/guides/bound) · [Apps Script project settings](https://developers.google.com/apps-script/guides/projects) · [Script and spreadsheet time zones](https://developers.google.com/apps-script/reference/base/session#getScriptTimeZone())
3. Reload the spreadsheet and select **Parking Records → Map Parking Data**. Grant Gmail and Sheets access when prompted on first use. After the import runs, check the `Parking Data` tab for new rows. [Google Apps Script authorization](https://developers.google.com/apps-script/guides/services/authorization)

Saving the bound script is sufficient to run it from the menu. There is no separate versioned deployment or installable trigger to configure. Each spreadsheet needs its own bound copy. [Bound scripts](https://developers.google.com/apps-script/guides/bound) · [Apps Script deployments](https://developers.google.com/apps-script/concepts/deployments)

## Google services and OAuth scopes

The script uses the built-in `GmailApp` and `SpreadsheetApp` services. The default Apps Script Cloud project is sufficient. Setup requires no manual enablement of the Gmail API, Sheets API, or Apps Script API, and no advanced services or API keys. [Google’s guide to advanced services](https://developers.google.com/apps-script/guides/services/advanced)

| Service | OAuth scope | Purpose |
| --- | --- | --- |
| Gmail | `https://mail.google.com/` | `GmailApp` requires full mailbox access. The importer uses it to search threads and read message dates and bodies. [GmailApp reference](https://developers.google.com/apps-script/reference/gmail/gmail-app) |
| Google Sheets | `https://www.googleapis.com/auth/spreadsheets` | Read and write spreadsheet data. `https://www.googleapis.com/auth/spreadsheets.currentonly` is sufficient if you explicitly limit the Sheets scope to the bound file. [SpreadsheetApp reference](https://developers.google.com/apps-script/reference/spreadsheet/spreadsheet-app) · [Range reference](https://developers.google.com/apps-script/reference/spreadsheet/range#setValue(Object)) |

Apps Script detects scopes from the code by default. Check **Overview → Project OAuth Scopes** to see what the project requests. To limit Sheets access explicitly, set `oauthScopes` in `appsscript.json` to the Gmail scope and the `spreadsheets.currentonly` scope above. [Google’s OAuth scope guide](https://developers.google.com/apps-script/concepts/scopes)

## Example

This fictional email has the subject `Parking Receipt - ParkChicago` and a message date of February 14, 2025. Its HTML body contains the following excerpt.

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

- Each run searches at most 200 Gmail threads, with no pagination. An email dated before `searchYear` stops the scan after its thread, so some receipts for the target year can be missed.
- The Gmail query matches threads. Within each thread the script checks message dates only, so replies or other non-receipt messages can reach the parser.
- The parser expects exact ParkChicago labels, a six-character zone number, and 26-character timestamps. Missing fields or changes to the receipt HTML can produce incorrect values or an import error.
- Rerunning the import can append duplicate rows. The script logs parsed receipt fields in Apps Script execution logs.
