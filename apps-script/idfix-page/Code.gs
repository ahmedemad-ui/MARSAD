// The page a person opens from the email to correct their National ID.
// A separate Apps Script project on purpose: it has no permissions and no functions a visitor could call.
// It only shows index.html; the page talks to the MARSAD backend with the private code in the link.
// Set the Script Property BACKEND_URL to the MARSAD backend web app address. Deploy: Execute as Me · Anyone.
function doGet(e) {
  var t = HtmlService.createTemplateFromFile('index');
  // The name is k: Google keeps c and sid for itself and answers 400 when a link uses them.
  t.code = String((e && e.parameter && e.parameter.k) || '').replace(/[^0-9a-f]/g, '').slice(0, 40);
  t.api = PropertiesService.getScriptProperties().getProperty('BACKEND_URL') || '';
  return t.evaluate().setTitle('National ID correction · GIE').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
