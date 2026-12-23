// The answers of the teams data form, as the real sheet gives them. Made-up people.
import { newBook, Sheet, props } from './sheets-mock.mjs';
const H = ['Timestamp', 'Country', 'Team name', 'Team Idea Description in English', 'Team Idea Description in Arabic', '1st Team Member Name', '1st Team Member E-mail', '1st Team Member Passport Number', '2nd Team Member Name', '2nd Team Member E-mail', '2nd Team Member Passport Number', 'Team Logo', '2nd Team Member Full Name (as written in the passport)'];
export function answers(names, title = 'Teams data') {
  const [a, b, c] = names, bk = newBook(title);
  bk.s.push(new Sheet('Overview', [['']]), new Sheet('Passport check', [['Passport check'], ['Fills itself'], [''], ['Team', 'Country', 'Member', 'Name', 'Name as in the passport', 'Passport expiry', 'Status', 'What to fix'],
    [a, 'Jordan', '1st', 'Sami Sample One', 'Sami Sample One', '', 'Ready', ''], [a, 'Jordan', '2nd', 'Rana Sample Two', 'Rana', '', 'Fix', 'Passport name is not complete\nPassport expires too soon (1 Dec 2027)'],
    [b, 'Tunisia', '1st', 'Ali Sample Three', 'Ali Sample Three', '', 'Fix', 'Visa photo is missing'], [b, 'Tunisia', '2nd', 'Ola Sample Four', 'Ola Sample Four', '', 'Ready', ''],
    [c, 'Egypt', '1st', 'Mona Sample Five', 'Mona Sample Five', '', 'Old answer', 'Older answer: this team sent a newer one'], ['', '', '', '', '', '', '', '']]),
    new Sheet('Form Responses 1', [H, ['', 'Jordan', a.toUpperCase() + ' ', 'x', 'x', 'Sami', 'sami@ex.com', 'N1234567', 'Rana', 'rana@ex.com', 'N7654321', 'https://drive.google.com/open?id=1abcdefghijklmnopqrstuvwxyz012', 'Rana Sample Two'], ['', 'Tunisia', b, 'x', 'x', 'Ali', 'wrong mail', 'X1111111', 'Ola', 'ola@ex.com', 'X2222222', '', 'Ola Sample Four']]));
  const tr = newBook('AFC travel'); tr.s.push(new Sheet('Teams & Flights', [['Arab FinTech'], ['sub'], [''], ['Team', '', '', ''], ['Team', 'Country', 'Logo', 'Name (as in passport)', 'Flight number']]));
  const s = JSON.parse(props['settings:fintech'] || '{}'); props['settings:fintech'] = JSON.stringify({ ...s, teamsForm: 'https://docs.google.com/forms/d/e/sample/viewform', teamsSheet: bk.getUrl(), teamsTravel: tr.getUrl() });
  return { ...bk, s: bk.s, tr, setName: n => { bk.name = n; } };
}
