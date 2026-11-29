// Example texts. Every person, number and address here is made up: phone numbers come from
// the ranges PTS and Ofcom reserve for fiction, the personnummer is one of Skatteverket's
// published test numbers, and the email domains are reserved by RFC 2606.
export const EXAMPLES = {
  sv: `Hej Karin!

Tack för samtalet i morse. Som vi sa skickar jag uppgifterna om den nya konsulten Johan Lindqvist så att du kan lägga upp honom i lönesystemet.

Personnummer: 19901116-2964
Adress: Kvarngatan 14, 413 01 Göteborg
Telefon: 070-174 06 43
Lön till: SE45 5000 0000 0583 9825 7466

Johan börjar hos Norrsken Logistik AB den 1 mars och sitter på kontoret i Malmö. Hör av dig till mig eller till Elin Ek (elin.ek@example.com) om något saknas.

Vänliga hälsningar
Märta Sjöberg`,
  en: `Hi Sarah,

Following up on ticket #48213. The customer, Michael Turner, says he was charged twice for his order and would like a refund to card 4242 4242 4242 4242.

He lives at 14 Willow Lane, Bristol BS1 4ST and can be reached on +44 7700 900123 or michael.turner@example.org. His login attempts came from 203.0.113.42.

Michael is happy to talk to someone from Bluefin Analytics on Thursday. Could you or Priya Patel give him a call?

Thanks,
Oliver`,
} as const;
