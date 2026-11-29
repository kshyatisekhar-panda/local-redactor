/**
 * Hand written templates for the synthetic test set. Slots in braces are filled with fake
 * values by generate.ts, which also records where each labelled value ends up.
 *
 * Labelled slots: p1..p3 (with .first .last .email .url), org1 org2, city1 city2, phone1 phone2,
 * pnr1 pnr2, snr1, orgnr1, iban1, card1, ip1 ip2, addr1, street1, postcity1.
 * Unlabelled distractors: date, time, amount, order, ticket, puburl, version, room, num.
 */
import type { Lang } from './fake';

export interface Template {
  kind: string;
  text: string;
}

export const TEMPLATES: Record<Lang, Template[]> = {
  sv: [
    {
      kind: 'email',
      text: `Hej {p1.first}!

Tack för mötet i {city1} igår. Jag har pratat med {p2} på {org1} och de vill gå vidare med offerten. Kan du ringa mig på {phone1} när du har en stund?

Vänliga hälsningar
{p3}
{org2}
{p3.email}`,
    },
    {
      kind: 'support',
      text: `Ärende {ticket}: Kunden {p1} hör av sig om fakturan på {amount} som förföll {date}. Hon nås på {p1.email} eller {phone1}. Personnummer {pnr1}. Kontrollera betalningen mot konto {iban1} innan vi skickar påminnelse.`,
    },
    {
      kind: 'meeting',
      text: `Mötesanteckningar {date}
Närvarande: {p1}, {p2}, {p3.first}
1. {p2.first} går igenom budgeten för kontoret i {city1}.
2. {p1.first} tar kontakt med {org1} om det nya avtalet, version {version}.
3. Nästa möte {date} kl. {time} i rum {room}.`,
    },
    {
      kind: 'hr',
      text: `Ny medarbetare: {p1}, personnummer {pnr1}, börjar på avdelningen i {city1} den {date}. Adress: {addr1}. Lönen betalas till {iban1}. Närmaste chef är {p2}.`,
    },
    {
      kind: 'rental',
      text: `Hyresgästen {p1} på {street1} har anmält vattenläcka i badrummet. Hantverkare från {org1} kommer {date} mellan {time} och 12.00. Kontakta {p1.first} på {phone1} om nyckel behövs.`,
    },
    {
      kind: 'invoice',
      text: `Faktura {order}
Leverantör: {org1}, org.nr {orgnr1}
Kund: {p1}, {addr1}
Belopp att betala: {amount}
Betala till IBAN {iban1} senast {date}. Frågor? Mejla {p2.email}.`,
    },
    {
      kind: 'chat',
      text: `hej {p1.first}, kan du skicka {p2.first}s nummer? jag har bara hennes mejl {p2.email}. vi ses i {city1} på fredag 😊`,
    },
    {
      kind: 'medical',
      text: `Remiss från {org1}. Patient: {p1}, {pnr1}, {postcity1}. Telefon {phone1}. Patienten har haft besvär sedan {date}. Ansvarig läkare {p2}.`,
    },
    {
      kind: 'it',
      text: `Incident {ticket}: Användaren {p1.email} har låsts ute efter för många inloggningsförsök från IP {ip1}. Senaste lyckade inloggning kom från {ip2}. {p2} på IT i {city1} har återställt kontot. Klient {version}.`,
    },
    {
      kind: 'coordination',
      text: `{p1} saknar svenskt personnummer men har samordningsnummer {snr1}. Hon arbetar för {org1} i {city1} sedan {date}. Kontaktuppgifter: {phone1}, {p1.email}.`,
    },
    {
      kind: 'order',
      text: `Beställning {order} från {p1} har skickats till {addr1}. Betalt med kort {card1}. Leverans beräknas {date}. Spåra paketet på {puburl}`,
    },
    {
      kind: 'reference',
      text: `Referens för {p1}: {p1.first} arbetade hos oss på {org1} mellan 2019 och 2023 som projektledare. Ring gärna mig, {p2}, på {phone1} för mer information.`,
    },
    {
      kind: 'school',
      text: `Till vårdnadshavare för {p1} i klass {room}. Utvecklingssamtalet blir {date} kl. {time}. Hör av er till mentor {p2} på {p2.email} om tiden inte passar.`,
    },
    {
      kind: 'profile',
      text: `Kandidat: {p1}, {city1}. LinkedIn: {p1.url}. Har tidigare arbetat på {org1} och {org2}. Rekommenderas av {p2}.`,
    },
    {
      kind: 'insurance',
      text: `Skadeanmälan {ticket}. Försäkringstagare {p1} ({pnr1}), {addr1}. Cykeln stals utanför {org1} den {date}. Ersättning betalas till {iban1}.`,
    },
    {
      kind: 'noise',
      text: `Påminnelse: systemuppdatering till version {version} sker {date} kl. {time}. Planerat avbrott cirka {num} minuter. Se {puburl} för detaljer. Ärende {ticket}.`,
    },
    {
      kind: 'board',
      text: `Protokoll styrelsemöte i {org1}, org.nr {orgnr1}. Ordförande {p1} öppnade mötet. {p2} valdes till sekreterare. Föreningens adress är {addr1}.`,
    },
    {
      kind: 'handover',
      text: `Överlämning: {p1.first} tar över kunden {org1} från {p2}. Kontaktperson hos kunden är {p3}, {phone1}, {p3.email}. Avtalet löper till {date}.`,
    },
    {
      kind: 'travel',
      text: `Resa för {p1}: tåg från {city1} till {city2} den {date}, hotell på {street1}. Bokningsnummer {order}. Vid frågor ring {phone1}.`,
    },
    {
      kind: 'complaint',
      text: `Jag heter {p1} och bor på {addr1}. Den {date} beställde jag en tvättmaskin från {org1} men den har inte kommit. Mitt kundnummer är {num}. Ring {phone1} eller mejla {p1.email}.`,
    },
    {
      kind: 'moving',
      text: `Adressändring för {p1} ({snr1}): ny adress {addr1} från och med {date}. Tidigare bodde hon i {postcity1}. Ny kod till porten skickas till {p1.email}.`,
    },
    {
      kind: 'developer',
      text: `Bidrag till projektet kom från {p1} ({p1.github}) och {p2}. Felrapporten skickades från {ip1} och gäller version {version}. {p1.first} jobbar på {org1} i {city1}.`,
    },
  ],
  en: [
    {
      kind: 'email',
      text: `Hi {p1.first},

Great to meet you in {city1} last week. I spoke with {p2} at {org1} and they would like to move forward. Could you give me a call on {phone1} when you have a minute?

Best regards,
{p3}
{org2}
{p3.email}`,
    },
    {
      kind: 'support',
      text: `Ticket {ticket}: Customer {p1} says the invoice for {amount} due on {date} was charged twice. Reach her at {p1.email} or {phone1}. Refund to IBAN {iban1} once finance approves.`,
    },
    {
      kind: 'meeting',
      text: `Meeting notes, {date}
Attendees: {p1}, {p2}, {p3.first}
1. {p2.first} walked through the {city1} office budget.
2. {p1.first} will follow up with {org1} about the renewal, version {version} of the contract.
3. Next meeting {date} at {time} in room {room}.`,
    },
    {
      kind: 'hr',
      text: `New starter: {p1} joins the {city1} team on {date}. Home address: {addr1}. Emergency contact is {p2} on {phone1}. Line manager: {p3}.`,
    },
    {
      kind: 'rental',
      text: `Tenant {p1} at {street1} reported a leak under the kitchen sink. An engineer from {org1} will visit on {date} between {time} and noon. Call {p1.first} on {phone1} if you need access.`,
    },
    {
      kind: 'invoice',
      text: `Invoice {order}
Supplier: {org1}
Bill to: {p1}, {addr1}
Amount due: {amount}
Please pay to IBAN {iban1} by {date}. Questions? Email {p2.email}.`,
    },
    {
      kind: 'chat',
      text: `hey {p1.first}, do you have {p2.first}'s number? I only have her email {p2.email}. see you in {city1} on friday!`,
    },
    {
      kind: 'medical',
      text: `Referral from {org1}. Patient: {p1}, {addr1}. Phone {phone1}. Symptoms since {date}. Referring clinician: Dr {p2}.`,
    },
    {
      kind: 'it',
      text: `Incident {ticket}: user {p1.email} was locked out after repeated failed logins from {ip1}. Last good login came from {ip2}. {p2} from IT in {city1} reset the account. Client {version}.`,
    },
    {
      kind: 'swedish-colleague',
      text: `Our contractor in {city1}, {p1}, needs to be paid this month. Her personnummer is {pnr1} and she invoices through {org1}, company registration number {orgnr1}. Pay to {iban1}.`,
    },
    {
      kind: 'order',
      text: `Order {order} for {p1} has shipped to {addr1}. Paid with card {card1}. Expected delivery {date}. Track it at {puburl}`,
    },
    {
      kind: 'reference',
      text: `Reference for {p1}: {p1.first} worked with us at {org1} from 2019 to 2023 as a project lead. Feel free to call me, {p2}, on {phone1}.`,
    },
    {
      kind: 'school',
      text: `Dear parents of {p1} in class {room}. Parent evening is on {date} at {time}. Please contact {p2} at {p2.email} if the time does not suit you.`,
    },
    {
      kind: 'profile',
      text: `Candidate: {p1}, based in {city1}. Profile: {p1.url}. Previously at {org1} and {org2}. Referred by {p2}.`,
    },
    {
      kind: 'insurance',
      text: `Claim {ticket}. Policy holder {p1}, {addr1}. The bike was stolen outside {org1} on {date}. Card on file {card1}. Contact {phone1}.`,
    },
    {
      kind: 'noise',
      text: `Reminder: the platform moves to version {version} on {date} at {time}. Expect about {num} minutes of downtime. Details at {puburl}. Reference {ticket}.`,
    },
    {
      kind: 'board',
      text: `Minutes of the {org1} board meeting held in {city1}. {p1} chaired the meeting and {p2} took notes. {p3} sent apologies.`,
    },
    {
      kind: 'handover',
      text: `Handover: {p1.first} takes over the {org1} account from {p2}. The client contact is {p3}, {phone1}, {p3.email}. The contract runs until {date}.`,
    },
    {
      kind: 'travel',
      text: `Travel for {p1}: train from {city1} to {city2} on {date}, hotel on {street1}. Booking reference {order}. Questions? Call {phone1}.`,
    },
    {
      kind: 'relocation',
      text: `{p1} is relocating to our Swedish office. Until the personnummer arrives she has samordningsnummer {snr1}. For now, post can go to the office in {postcity1}. Send the welcome pack to {p1.email}.`,
    },
    {
      kind: 'developer',
      text: `The patch came from {p1} ({p1.github}) and was reviewed by {p2}. The crash report was sent from {ip1} on version {version}. {p1.first} works at {org1} in {city1}.`,
    },
    {
      kind: 'complaint',
      text: `My name is {p1} and I live at {addr1}. On {date} I ordered a washing machine from {org1} and it never arrived. My customer number is {num}. Call {phone1} or email {p1.email}.`,
    },
  ],
};
