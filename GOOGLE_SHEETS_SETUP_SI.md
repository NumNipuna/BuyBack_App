# Google Sheets දත්ත ගබඩාව සැකසීම

මෙම උපදෙස් අනුව local app එක Google Sheets භාවිත කරයි. AWS copy එකේ `.env.local` වෙනස් නොකළොත් එය PostgreSQL භාවිත කරමින්ම පවතී.

## 1. Google Sheet එක සාදන්න

1. Google Drive තුළ අලුත් Google Sheet එකක් සාදන්න. උදාහරණ නම: `BuyBack Database`.
2. Sheet URL එකෙන් `/d/` සහ `/edit` අතර ඇති දිගු අකුරු/අංක කොටස copy කරගන්න. එය `SPREADSHEET_ID` වේ.

## 2. Apps Script එක සකසන්න

1. Sheet එකේ **Extensions → Apps Script** තෝරන්න.
2. එහි `Code.gs` ගොනුවේ තිබෙන කේතය ඉවත් කර, මේ project එකේ `google-apps-script/Code.gs` ගොනුවේ සම්පූර්ණ කේතය paste කර Save කරන්න.
3. Apps Script එකේ **Project Settings** විවෘත කර **Script properties** යටතේ මේ දෙක එක් කරන්න:
   - `SPREADSHEET_ID` = ඉහත copy කරගත් Sheet ID එක
   - `API_KEY` = අලුත් දිගු අහඹු රහසක්. අකුරු/අංක 40ක් හෝ ඊට වැඩි එකක් භාවිත කරන්න.
4. නැවත Editor වෙත ගොස් function ලැයිස්තුවෙන් `setup` තෝරා **Run** කරන්න. Google අවසර ඉල්ලූ විට ඔබේ Google ගිණුමෙන් අවසර දෙන්න. Sheet එකේ `BuyBackBatches` tab එක සහ column නාම සෑදේ.
5. **Deploy → New deployment → Select type → Web app** තෝරන්න. **Execute as: Me** සහ **Who has access: Anyone** තෝරා Deploy කරන්න. පෙන්වන URL එක copy කරගන්න. මෙයට Google Sheet එකේ public link එක සෑදෙන්නේ නැහැ; app එකේ server එකට API key එකත් අවශ්‍යයි.

> ආයතනික Google Workspace එකේ `Anyone` තේරීම අවහිර නම්, Apps Script web app deploy කරන්න administrator අවසර අවශ්‍ය විය හැක.

## 3. Local app එක සම්බන්ධ කරන්න

Project folder එකේ `.env.local` ගොනුවක් සාදා, නැත්නම් දැනට තිබෙන `.env.local` ගොනුව විවෘත කර:

```env
DATA_STORE=google_sheets
GOOGLE_APPS_SCRIPT_URL=https://script.google.com/macros/s/DEPLOYMENT_ID/exec
GOOGLE_SHEETS_API_KEY=Apps-Script-හි-දැමූ-එකම-රහස
```

`GOOGLE_APPS_SCRIPT_URL` වෙනුවට deploy කළ විට ලැබුණු සම්පූර්ණ URL එක දාන්න. `GOOGLE_SHEETS_API_KEY` සඳහා Apps Script Script properties හි `API_KEY` අගයම දාන්න.

එම `.env.local` තුළ login සඳහා දැනට භාවිත කරන `APP_USER_1`, `APP_PASSWORD_1`, `APP_USER_2`, `APP_PASSWORD_2`, සහ `SESSION_SECRET` අගයන් ද තිබිය යුතුයි. දැනට තියෙන local `.env.local` ගොනුවේ ඒවා තිබේ නම් ඉවත් නොකරන්න. රහස් අගයන් chat එකට, screenshot එකක හෝ GitHub වෙත දාන්න එපා.

## 4. App එක ක්‍රියාත්මක කර බලන්න

PowerShell තුළ project folder එකට ගොස්:

```powershell
npm.cmd run dev
```

Browser එකෙන් `http://localhost:3000` විවෘත කර Sanjeewa හෝ Hansi login එකෙන් ඇතුල් වී batch එකක් save කරන්න. එය Google Sheet එකේ `BuyBackBatches` tab එකට එක්විය යුතුයි. Catching Data එකත් එම row එක update කරයි.

**සටහන:** `.env.local` local app එකට පමණක් බලපායි. AWS එකේ app එකත් Google Sheets වෙත මාරු කිරීමට අවශ්‍ය නම් AWS server එකේ environment settings වෙනම වෙනස් කර restart/redeploy කළ යුතුයි. එවිට AWS එකෙන් PostgreSQL වෙත නොව Google Sheets වෙත ලියවෙනවා.

## KPI ප්‍රමිතීන් සකසන්න

1. Project එකේ `google-apps-script/Code.gs` හි සම්පූර්ණ නව කේතය Apps Script editor එකේ paste කර Save කරන්න.
2. Function list එකෙන් `setup` තෝරා **Run** කරන්න. මෙය `KPI-Standards` tab එක සහ `metricKey`, `standard`, `standardRate`, `updatedAt` headings ස්වයංක්‍රීයව සාදයි. පරණ tab එකේ `updatedAt` third column එකේ තිබේ නම් `setup()` එය data සමඟ fourth column එකට මාරු කර `standardRate` සඳහා third column එක එක් කරයි. එම tab එකේ headings හෝ data අතින් වෙනස් නොකරන්න.
3. **Deploy → Manage deployments → Edit → New version → Deploy** තෝරා නව Apps Script version එක deploy කරන්න. දැනට තිබෙන `/exec` URL එකම භාවිත කරන්න.
4. App එකේ KPI page එක refresh කරන්න. එක් එක් KPI card එකේ පහළ දකුණු පැත්තේ pencil icon එක තෝරා `Standard` සහ `Standard Rate` යන අගයන් දෙකම ඇතුළත් කර Save කරන්න. අගයන් දෙකම `KPI-Standards` tab එකට ලියවෙයි. Card එකේ Achieved/Not Achieved තීරණයට භාවිත වන්නේ `Standard Rate` පමණයි.

KPI-Summary tab එකේ PEF Pass Rate F column (`PEF %`), Average Weight Rate G column (`averageWeight %`), FCR Rate H column (`fcr %`), සහ Mortality Rate I column (`mortalityRate %`) වෙතින් ගනී. මේවා හතරම percentage values වේ. KPI card එකේ FCR Rate එක Standard Rate එකට වැඩි හෝ සමාන නම් **Achieved** වේ; අනෙක් rate තුනටත් Standard Rate එකට වැඩි හෝ සමාන විය යුතුයි. අදාළ card එක green/red වර්ණයෙන් පෙන්වයි. Percentage standards සම්පූර්ණ ප්‍රතිශත අගයක් ලෙස ඇතුළත් කරන්න: උදාහරණයක් ලෙස 95% සඳහා `95` යොදන්න. පැරණි raw-value standards තිබේ නම් ඒවා percentage targets ලෙස යාවත්කාලීන කරන්න.

### KPI card donut charts

Donut chart එක KPI page එකේ තෝරාගත් මාසයට අදාළ batches පමණක් ගණනය කරයි. මාසය තීරණය කරන්නේ `BuyBackBatches` හි Catching Date G column එකෙන් (Input Date එකෙන් නොවේ); D column එකේ batch number එක තිබිය යුතුයි. එය `KPI-Standards` tab එකේ එක් එක් metric සඳහා ඇති `standard` අගය සමඟ batch values සසඳයි; `standardRate` මෙයට භාවිත නොවේ. FCR සඳහා J, Average Weight සඳහා L, Mortality Rate සඳහා O, සහ PEF සඳහා Q columns භාවිත වේ. FCR අගය standard එකට අඩු හෝ සමාන නම් pass වේ; අනෙක් metrics තුනේ අගය standard එකට වැඩි හෝ සමාන නම් pass වේ. Donut මැද පෙන්වන්නේ pass count / evaluate කළ batches ගණනයි. Standard එකක් හෝ metric value එකක් නොමැති batch එක pass/fail ගණනයට ඇතුළත් නොවේ. මේ chart එක සඳහා `KPI-Standards` තුළ අදාළ sheet value එකට සමාන ඒකකයකින් `standard` එක ඇතුළත් කරන්න. උදාහරණයක් ලෙස Mortality Rate cell එක 4% ලෙස format වී තිබේ නම් එහි sheet value `0.04` ය; Standard එකත් `0.04` ලෙස යොදන්න.

## CatchingBreakdown report එක සක්‍රිය කිරීම

Input Birds සහ CatchingBreakdown සසඳන report එක සඳහා, Google Sheet එකේ `CatchingBreakdown` tab එකේ පළමු පේළියේ `Batch No`, `Healthy NOB`, `Disable NOB` යන column headings තිබිය යුතුයි. Apps Script එකේ `Code.gs` ගොනුව මේ project එකේ `google-apps-script/Code.gs` සමඟ යාවත්කාලීන කර Save කරන්න. ඉන්පසු **Deploy → Manage deployments → Edit → New version → Deploy** කරන්න. දැනට තිබෙන `.env.local` අගයන් වෙනස් කරන්න අවශ්‍ය නැහැ.
