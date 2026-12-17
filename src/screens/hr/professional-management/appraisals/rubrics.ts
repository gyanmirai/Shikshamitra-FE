import type { Criterion } from 'src/redux/hr/appraisals-api';

// Editable school examples. The weights are suggestions, independent of board reporting.
type Labels = { en: string; gu: string };
type Starter = {
  name: Labels;
  criteria: { weight: number; name: Labels; guidance: Labels }[];
};

const starters: Starter[] = [
  {
    name: { en: 'CBSE teachers', gu: 'CBSE શિક્ષકો' },
    criteria: [
      {
        weight: 30,
        name: { en: 'Competency-based teaching', gu: 'ક્ષમતા આધારિત શિક્ષણ' },
        guidance: {
          en: 'Describe a lesson where learners applied a concept to a new problem.',
          gu: 'વિદ્યાર્થીઓએ શીખેલા ખ્યાલનો ઉપયોગ નવી સમસ્યા ઉકેલવા કર્યો હોય એવા પાઠનું વર્ણન કરો.',
        },
      },
      {
        weight: 25,
        name: { en: 'Assessment and feedback', gu: 'મૂલ્યાંકન અને પ્રતિસાદ' },
        guidance: {
          en: 'Show how a classroom assessment changed the next lesson and how you checked progress.',
          gu: 'વર્ગખંડના મૂલ્યાંકનના આધારે તમે આગળના પાઠમાં શું બદલ્યું અને પ્રગતિ કેવી રીતે ચકાસી?',
        },
      },
      {
        weight: 20,
        name: { en: 'Inclusive participation', gu: 'સર્વસમાવેશક શિક્ષણ' },
        guidance: {
          en: 'Give an example of adapting an activity so more learners could participate.',
          gu: 'વધુ વિદ્યાર્થીઓ ભાગ લઈ શકે તે માટે પ્રવૃત્તિમાં કરેલા ફેરફારનું ઉદાહરણ આપો.',
        },
      },
      {
        weight: 15,
        name: { en: 'Professional learning', gu: 'વ્યાવસાયિક વિકાસ' },
        guidance: {
          en: 'Describe a practice tried after training or peer feedback and what you observed.',
          gu: 'તાલીમ કે સહકર્મીના પ્રતિસાદ પછી અજમાવેલી પદ્ધતિ અને તેના પરિણામનું વર્ણન કરો.',
        },
      },
      {
        weight: 10,
        name: { en: 'Ethics and family partnership', gu: 'નૈતિકતા અને વાલી સહકાર' },
        guidance: {
          en: 'Explain how you worked with families to support learning while protecting privacy.',
          gu: 'ગોપનીયતા જાળવીને અભ્યાસમાં મદદ કરવા વાલીઓ સાથે કેવી રીતે કામ કર્યું?',
        },
      },
    ],
  },
  {
    name: { en: 'GSEB teachers', gu: 'GSEB શિક્ષકો' },
    criteria: [
      {
        weight: 25,
        name: { en: 'Subject understanding', gu: 'વિષયની સમજ' },
        guidance: {
          en: 'Describe how a local example or practical activity helped learners explain a concept.',
          gu: 'સ્થાનિક ઉદાહરણ કે પ્રાયોગિક પ્રવૃત્તિથી વિદ્યાર્થીઓને ખ્યાલ સમજાવવામાં કેવી મદદ મળી?',
        },
      },
      {
        weight: 25,
        name: { en: 'Learning gaps and follow-up', gu: 'અધ્યયનમાં મુશ્કેલીઓ અને અનુકાર્ય' },
        guidance: {
          en: 'Identify a common difficulty from classwork, the support given and what a later task showed.',
          gu: 'વર્ગકાર્યમાં જણાયેલી સામાન્ય મુશ્કેલી, આપેલી મદદ અને પછીના કાર્યમાં દેખાયેલું પરિણામ જણાવો.',
        },
      },
      {
        weight: 20,
        name: { en: 'Language support', gu: 'ભાષાકીય સહાય' },
        guidance: {
          en: 'Show how you connected familiar words to subject vocabulary in the medium of instruction.',
          gu: 'પરિચિત શબ્દોને શિક્ષણના માધ્યમમાં વપરાતી વિષયની પરિભાષા સાથે કેવી રીતે જોડ્યા?',
        },
      },
      {
        weight: 15,
        name: { en: 'Inclusion and family support', gu: 'સમાવેશ અને વાલી સહકાર' },
        guidance: {
          en: 'Explain how you worked with families to remove a barrier to participation. Omit personal details.',
          gu: 'સહભાગિતામાં આવતી અડચણ દૂર કરવા વાલીઓ સાથે શું કર્યું? વ્યક્તિગત વિગતો આપશો નહીં.',
        },
      },
      {
        weight: 15,
        name: { en: 'Peer learning and training', gu: 'સહકર્મીઓ પાસેથી શીખવું અને તાલીમ' },
        guidance: {
          en: 'Describe a change you tried after a peer observation, DIKSHA course or local workshop.',
          gu: 'સહકર્મીના વર્ગનું અવલોકન, દીક્ષા અભ્યાસક્રમ કે સ્થાનિક કાર્યશાળા પછી કરેલો ફેરફાર જણાવો.',
        },
      },
    ],
  },
  {
    name: { en: 'Non-teaching staff', gu: 'બિનશૈક્ષણિક કર્મચારીઓ' },
    criteria: [
      {
        weight: 35,
        name: { en: 'Quality of work', gu: 'કામની ગુણવત્તા' },
        guidance: {
          en: 'Describe a routine duty and the checks you use to prevent errors.',
          gu: 'નિયમિત ફરજ અને તેમાં ભૂલો ટાળવા માટેની ચકાસણીનું વર્ણન કરો.',
        },
      },
      {
        weight: 25,
        name: { en: 'Safety and confidentiality', gu: 'સલામતી અને ગોપનીયતા' },
        guidance: {
          en: 'Explain how you follow school safeguards and report concerns without sharing private details.',
          gu: 'શાળાના સલામતીના નિયમો કેવી રીતે પાળો છો અને ખાનગી વિગતો જાહેર કર્યા વિના સમસ્યા કેવી રીતે જણાવો છો?',
        },
      },
      {
        weight: 25,
        name: { en: 'Service and teamwork', gu: 'સેવા અને ટીમમાં સહકાર' },
        guidance: {
          en: 'Describe how you coordinated with colleagues to resolve a request on time.',
          gu: 'વિનંતીનો સમયસર ઉકેલ લાવવા સહકર્મીઓ સાથે કેવી રીતે સંકલન કર્યું?',
        },
      },
      {
        weight: 15,
        name: { en: 'Process improvement', gu: 'કાર્યપદ્ધતિમાં સુધારો' },
        guidance: {
          en: 'Give an example of a change that reduced delays or repeated work.',
          gu: 'વિલંબ કે કામનું પુનરાવર્તન ઘટાડતા ફેરફારનું ઉદાહરણ આપો.',
        },
      },
    ],
  },
  {
    name: { en: 'School leaders', gu: 'શાળાના વડાઓ' },
    criteria: [
      {
        weight: 30,
        name: { en: 'Instructional leadership', gu: 'શૈક્ષણિક નેતૃત્વ' },
        guidance: {
          en: 'Show how classroom observations led to teacher support and a follow-up visit.',
          gu: 'વર્ગના અવલોકન પછી શિક્ષકને કેવી મદદ કરી અને પછીની મુલાકાતમાં શું જાણવા મળ્યું?',
        },
      },
      {
        weight: 25,
        name: { en: 'Staff development', gu: 'કર્મચારીઓનો વિકાસ' },
        guidance: {
          en: 'Explain how you identified a staff learning need and checked the impact of training.',
          gu: 'કર્મચારીઓની તાલીમની જરૂરિયાત કેવી રીતે ઓળખી અને તાલીમની અસર કેવી રીતે ચકાસી?',
        },
      },
      {
        weight: 25,
        name: { en: 'Safety and inclusion', gu: 'સલામતી અને સમાવેશ' },
        guidance: {
          en: 'Describe how you checked a school safeguard and followed up on gaps. Omit personal details.',
          gu: 'શાળાની સલામતીની વ્યવસ્થા કેવી રીતે ચકાસી અને ખામીઓ દૂર કરવા શું કર્યું? વ્યક્તિગત વિગતો આપશો નહીં.',
        },
      },
      {
        weight: 20,
        name: { en: 'School improvement', gu: 'શાળાનો વિકાસ' },
        guidance: {
          en: 'Describe a school priority, how families or staff contributed and what changed.',
          gu: 'શાળાની એક પ્રાથમિકતા, તેમાં વાલીઓ કે કર્મચારીઓનું યોગદાન અને થયેલો ફેરફાર જણાવો.',
        },
      },
    ],
  },
];

const languages = ['en', 'gu'] as const;

export const rubrics: { name: string; criteria: Criterion[] }[] = languages.flatMap((language) =>
  starters.map((starter) => ({
    name: starter.name[language],
    criteria: starter.criteria.map(({ name, guidance, weight }) => ({
      name: name[language],
      guidance: guidance[language],
      weight,
    })),
  }))
);
