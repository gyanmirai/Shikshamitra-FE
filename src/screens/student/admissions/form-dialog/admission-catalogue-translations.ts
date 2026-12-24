import type {
  AdmissionFormField,
  AdmissionFormTranslation,
} from 'src/redux/student/admissions/admission-forms-api';

import { parseEditableAdmissionChoices } from './field-choice-options';

// Localized copy for the admission Student field catalogue and its static choices.
const copy: Record<string, readonly [string, string]> = {
  'actual joining date': ['वास्तविक प्रवेश तिथि', 'વાસ્તવિક જોડાવાની તારીખ'],
  'student profile photo': ['विद्यार्थी का प्रोफ़ाइल फ़ोटो', 'વિદ્યાર્થીનો પ્રોફાઇલ ફોટો'],
  'student aadhaar number': ['विद्यार्थी का आधार नंबर', 'વિદ્યાર્થીનો આધાર નંબર'],
  'student pan number': ['विद्यार्थी का पैन नंबर', 'વિદ્યાર્થીનો પાન નંબર'],
  'single-parent child': ['एकल अभिभावक की संतान', 'એકલ વાલીનું બાળક'],
  'single child': ['इकलौती संतान', 'એકમાત્ર સંતાન'],
  'sibling students': ['भाई-बहन विद्यार्थी', 'ભાઈ-બહેન વિદ્યાર્થીઓ'],
  'place of birth': ['जन्म स्थान', 'જન્મ સ્થળ'],
  nationality: ['राष्ट्रीयता', 'રાષ્ટ્રીયતા'],
  'mother tongue': ['मातृभाषा', 'માતૃભાષા'],
  religion: ['धर्म', 'ધર્મ'],
  'social category': ['सामाजिक वर्ग', 'સામાજિક વર્ગ'],
  caste: ['जाति', 'જાતિ'],
  'has a disability': ['दिव्यांगता है', 'દિવ્યાંગતા છે'],
  'disability details': ['दिव्यांगता का विवरण', 'દિવ્યાંગતાની વિગતો'],
  'guardian relationship': ['अभिभावक से संबंध', 'વાલી સાથેનો સંબંધ'],
  'father name': ['पिता का नाम', 'પિતાનું નામ'],
  'father mobile': ['पिता का मोबाइल नंबर', 'પિતાનો મોબાઇલ નંબર'],
  'father occupation': ['पिता का व्यवसाय', 'પિતાનો વ્યવસાય'],
  'mother name': ['माता का नाम', 'માતાનું નામ'],
  'mother mobile': ['माता का मोबाइल नंबर', 'માતાનો મોબાઇલ નંબર'],
  'mother occupation': ['माता का व्यवसाय', 'માતાનો વ્યવસાય'],
  'alternate guardian name': ['वैकल्पिक अभिभावक का नाम', 'વૈકલ્પિક વાલીનું નામ'],
  'student mobile': ['विद्यार्थी का मोबाइल नंबर', 'વિદ્યાર્થીનો મોબાઇલ નંબર'],
  'student email': ['विद्यार्थी का ईमेल', 'વિદ્યાર્થીનું ઇમેઇલ'],
  'secondary contact number': ['वैकल्पिक संपर्क नंबर', 'વૈકલ્પિક સંપર્ક નંબર'],
  'address line 3': ['पते की पंक्ति 3', 'સરનામાની પંક્તિ 3'],
  'emergency contact name': ['आपातकालीन संपर्क का नाम', 'આપાતકાલીન સંપર્કનું નામ'],
  'emergency contact number': ['आपातकालीन संपर्क नंबर', 'આપાતકાલીન સંપર્ક નંબર'],
  'previous school name': ['पिछले विद्यालय का नाम', 'અગાઉની શાળાનું નામ'],
  'previous school board': ['पिछले विद्यालय का बोर्ड', 'અગાઉની શાળાનું બોર્ડ'],
  'previous school medium': ['पिछले विद्यालय का माध्यम', 'અગાઉની શાળાનું માધ્યમ'],
  'last class attended': ['अंतिम अध्ययन की कक्षा', 'છેલ્લે અભ્યાસ કરેલ ધોરણ'],
  'last academic year': ['पिछला शैक्षणिक वर्ष', 'છેલ્લું શૈક્ષણિક વર્ષ'],
  'transfer certificate number': ['स्थानांतरण प्रमाणपत्र नंबर', 'શાળા છોડવાના પ્રમાણપત્રનો નંબર'],
  'date of leaving': ['विद्यालय छोड़ने की तिथि', 'શાળા છોડ્યાની તારીખ'],
  'blood group': ['रक्त समूह', 'રક્ત જૂથ'],
  allergies: ['एलर्जी', 'એલર્જી'],
  'medical conditions': ['स्वास्थ्य संबंधी स्थितियाँ', 'આરોગ્ય સંબંધિત સ્થિતિઓ'],
  'current medication': ['वर्तमान दवाएँ', 'હાલની દવાઓ'],
  'accessibility support needed': ['आवश्यक सुगम्यता सहायता', 'જરૂરી સુલભતા સહાય'],
  'rte eligibility category': ['आरटीई पात्रता वर्ग', 'આરટીઈ પાત્રતા વર્ગ'],
  'bpl status': ['बीपीएल स्थिति', 'બીપીએલ સ્થિતિ'],
  'bpl card number': ['बीपीएल कार्ड नंबर', 'બીપીએલ કાર્ડ નંબર'],
  'income certificate number': ['आय प्रमाणपत्र नंबर', 'આવકના પ્રમાણપત્રનો નંબર'],
  'caste certificate number': ['जाति प्रमाणपत्र नंबर', 'જાતિના પ્રમાણપત્રનો નંબર'],
  'birth certificate number': ['जन्म प्रमाणपत्र नंबर', 'જન્મ પ્રમાણપત્રનો નંબર'],
  'birth certificate issue date': [
    'जन्म प्रमाणपत्र जारी करने की तिथि',
    'જન્મ પ્રમાણપત્ર જારી કરવાની તારીખ',
  ],
  'apaar id': ['अपार आईडी', 'અપાર આઈડી'],
  'pen number': ['पीईएन नंबर', 'પીઈએન નંબર'],
  'udise student code': ['यूडाइस विद्यार्थी कोड', 'યુડાઇસ વિદ્યાર્થી કોડ'],
  'name on identity document': ['पहचान दस्तावेज़ पर नाम', 'ઓળખ દસ્તાવેજ પરનું નામ'],
  'father email': ['पिता का ईमेल', 'પિતાનું ઇમેઇલ'],
  'father qualification': ['पिता की शैक्षणिक योग्यता', 'પિતાની શૈક્ષણિક લાયકાત'],
  'father designation': ['पिता का पद', 'પિતાનું પદ'],
  'father employer': ['पिता का नियोक्ता', 'પિતાના નિયોક્તા'],
  'mother email': ['माता का ईमेल', 'માતાનું ઇમેઇલ'],
  'mother qualification': ['माता की शैक्षणिक योग्यता', 'માતાની શૈક્ષણિક લાયકાત'],
  'mother designation': ['माता का पद', 'માતાનું પદ'],
  'mother employer': ['माता का नियोक्ता', 'માતાના નિયોક્તા'],
  'guardian occupation': ['अभिभावक का व्यवसाय', 'વાલીનો વ્યવસાય'],
  'sibling at this school': ['इस विद्यालय में भाई या बहन', 'આ શાળામાં ભાઈ કે બહેન'],
  'permanent address line 1': ['स्थायी पते की पंक्ति 1', 'કાયમી સરનામાની પંક્તિ 1'],
  'permanent address line 2': ['स्थायी पते की पंक्ति 2', 'કાયમી સરનામાની પંક્તિ 2'],
  'permanent address city': ['स्थायी पते का शहर', 'કાયમી સરનામાનું શહેર'],
  'permanent address state': ['स्थायी पते का राज्य', 'કાયમી સરનામાનું રાજ્ય'],
  'permanent address country': ['स्थायी पते का देश', 'કાયમી સરનામાનો દેશ'],
  'permanent address postal code': ['स्थायी पते का पिन कोड', 'કાયમી સરનામાનો પિન કોડ'],
  'permanent address same as current': [
    'स्थायी पता वर्तमान पते के समान है',
    'કાયમી સરનામું હાલના સરનામા જેવું છે',
  ],
  'emergency contact relationship': ['आपातकालीन संपर्क से संबंध', 'આપાતકાલીન સંપર્ક સાથેનો સંબંધ'],
  'distance from school (km)': ['विद्यालय से दूरी (किमी)', 'શાળાથી અંતર (કિમી)'],
  'previous school address': ['पिछले विद्यालय का पता', 'અગાઉની શાળાનું સરનામું'],
  'previous school student id': [
    'पिछले विद्यालय की विद्यार्थी आईडी',
    'અગાઉની શાળાની વિદ્યાર્થી આઈડી',
  ],
  'previous school index number': ['पिछले विद्यालय का अनुक्रमांक', 'અગાઉની શાળાનો અનુક્રમાંક'],
  'previous school marks percentage': [
    'पिछले विद्यालय के अंकों का प्रतिशत',
    'અગાઉની શાળાના ગુણની ટકાવારી',
  ],
  'reason for leaving previous school': [
    'पिछला विद्यालय छोड़ने का कारण',
    'અગાઉની શાળા છોડવાનું કારણ',
  ],
  'transfer certificate issue date': [
    'स्थानांतरण प्रमाणपत्र जारी करने की तिथि',
    'શાળા છોડવાનું પ્રમાણપત્ર જારી કરવાની તારીખ',
  ],
  'second language': ['द्वितीय भाषा', 'દ્વિતીય ભાષા'],
  'learning support needs': ['अधिगम सहायता की आवश्यकता', 'શીખવા માટે સહાયની જરૂરિયાત'],
  'height (cm)': ['ऊँचाई (सेमी)', 'ઊંચાઈ (સેમી)'],
  'weight (kg)': ['वज़न (किग्रा)', 'વજન (કિગ્રા)'],
  'immunisation summary': ['टीकाकरण का विवरण', 'રસીકરણની વિગતો'],
  'dietary restrictions': ['आहार संबंधी प्रतिबंध', 'આહાર સંબંધિત પ્રતિબંધો'],
  'hearing support': ['श्रवण सहायता', 'શ્રવણ સહાય'],
  'vision support': ['दृष्टि सहायता', 'દૃષ્ટિ સહાય'],
  'doctor name': ['चिकित्सक का नाम', 'ડૉક્ટરનું નામ'],
  'doctor phone': ['चिकित्सक का फ़ोन नंबर', 'ડૉક્ટરનો ફોન નંબર'],
  'preferred class': ['पसंदीदा कक्षा', 'પસંદગીનું ધોરણ'],
  'preferred board': ['पसंदीदा बोर्ड', 'પસંદગીનું બોર્ડ'],
  'preferred medium': ['पसंदीदा माध्यम', 'પસંદગીનું માધ્યમ'],
  'preferred campus': ['पसंदीदा परिसर', 'પસંદગીનું કેમ્પસ'],
  'transport needed': ['परिवहन की आवश्यकता', 'પરિવહનની જરૂરિયાત'],
  'preferred pickup area': ['पसंदीदा पिकअप क्षेत्र', 'પસંદગીનો પિકઅપ વિસ્તાર'],
  'student name': ['विद्यार्थी का नाम', 'વિદ્યાર્થીનું નામ'],
  'student first name': ['विद्यार्थी का प्रथम नाम', 'વિદ્યાર્થીનું પ્રથમ નામ'],
  'student middle name': ['विद्यार्थी का मध्य नाम', 'વિદ્યાર્થીનું મધ્ય નામ'],
  'student last name': ['विद्यार्थी का अंतिम नाम', 'વિદ્યાર્થીની અટક'],
  'student date of birth': ['विद्यार्थी की जन्म तिथि', 'વિદ્યાર્થીની જન્મ તારીખ'],
  'student gender': ['विद्यार्थी का लिंग', 'વિદ્યાર્થીનું લિંગ'],
  'guardian first name': ['अभिभावक का प्रथम नाम', 'વાલીનું પ્રથમ નામ'],
  'guardian last name': ['अभिभावक का अंतिम नाम', 'વાલીની અટક'],
  'guardian mobile': ['अभिभावक का मोबाइल नंबर', 'વાલીનો મોબાઇલ નંબર'],
  'guardian email': ['अभिभावक का ईमेल', 'વાલીનું ઇમેઇલ'],
  'primary contact': ['प्राथमिक संपर्क', 'પ્રાથમિક સંપર્ક'],
  source: ['स्रोत', 'સ્ત્રોત'],
  'source details': ['स्रोत का विवरण', 'સ્ત્રોતની વિગતો'],
  'communication language': ['संपर्क की भाषा', 'સંપર્કની ભાષા'],
  'address line 1': ['पते की पंक्ति 1', 'સરનામાની પંક્તિ 1'],
  'address line 2': ['पते की पंक्ति 2', 'સરનામાની પંક્તિ 2'],
  city: ['शहर', 'શહેર'],
  state: ['राज्य', 'રાજ્ય'],
  country: ['देश', 'દેશ'],
  'postal code': ['पिन कोड', 'પિન કોડ'],
  'middle name': ['मध्य नाम', 'મધ્ય નામ'],
  'father contact number': ['पिता का संपर्क नंबर', 'પિતાનો સંપર્ક નંબર'],
  'mother contact number': ['माता का संपर्क नंबर', 'માતાનો સંપર્ક નંબર'],
  'father phone': ['पिता का फ़ोन नंबर', 'પિતાનો ફોન નંબર'],
  'mother phone': ['माता का फ़ोन नंबर', 'માતાનો ફોન નંબર'],
  male: ['पुरुष', 'પુરુષ'],
  female: ['महिला', 'સ્ત્રી'],
  other: ['अन्य', 'અન્ય'],
  father: ['पिता', 'પિતા'],
  mother: ['माता', 'માતા'],
  guardian: ['अभिभावक', 'વાલી'],
  yes: ['हाँ', 'હા'],
  no: ['नहीं', 'ના'],
  website: ['वेबसाइट', 'વેબસાઇટ'],
  'walk-in': ['प्रत्यक्ष आगमन', 'રૂબરૂ મુલાકાત'],
  phone: ['फ़ोन', 'ફોન'],
  referral: ['सिफ़ारिश', 'ભલામણ'],
  campaign: ['अभियान', 'અભિયાન'],
  import: ['आयात', 'આયાત'],
  whatsapp: ['व्हाट्सऐप', 'વોટ્સએપ'],
  'existing parent': ['वर्तमान अभिभावक', 'હાલના વાલી'],
  manual: ['मैनुअल', 'મેન્યુઅલ'],
  'qr code': ['क्यूआर कोड', 'ક્યૂઆર કોડ'],
  'school fair': ['विद्यालय मेला', 'શાળા મેળો'],
  'social media': ['सोशल मीडिया', 'સોશિયલ મીડિયા'],
  english: ['अंग्रेज़ी', 'અંગ્રેજી'],
  hindi: ['हिन्दी', 'હિન્દી'],
  gujarati: ['गुजराती', 'ગુજરાતી'],
  marathi: ['मराठी', 'મરાઠી'],
  bengali: ['बंगाली', 'બંગાળી'],
  punjabi: ['पंजाबी', 'પંજાબી'],
  tamil: ['तमिल', 'તમિલ'],
  telugu: ['तेलुगु', 'તેલુગુ'],
  kannada: ['कन्नड़', 'કન્નડ'],
  malayalam: ['मलयालम', 'મલયાલમ'],
  urdu: ['उर्दू', 'ઉર્દૂ'],
  'first name': ['प्रथम नाम', 'પ્રથમ નામ'],
  'last name': ['अंतिम नाम', 'અટક'],
  'date of birth': ['जन्म तिथि', 'જન્મ તારીખ'],
  gender: ['लिंग', 'લિંગ'],
  'parent name': ['माता-पिता का नाम', 'માતા-પિતાનું નામ'],
  'parent or guardian name': ['माता-पिता या अभिभावक का नाम', 'માતા-પિતા અથવા વાલીનું નામ'],
  'name of parent or guardian': ['माता-पिता या अभिभावक का नाम', 'માતા-પિતા અથવા વાલીનું નામ'],
  'relationship to student': ['विद्यार्थी से संबंध', 'વિદ્યાર્થી સાથેનો સંબંધ'],
  'mobile number': ['मोबाइल नंबर', 'મોબાઇલ નંબર'],
  'email address': ['ईमेल पता', 'ઇમેઇલ સરનામું'],
  'parent contact number': ['माता-पिता का संपर्क नंबर', 'માતા-પિતાનો સંપર્ક નંબર'],
  'parent email': ['माता-पिता का ईमेल', 'માતા-પિતાનું ઇમેઇલ'],
  'pin code': ['पिन कोड', 'પિન કોડ'],
  'full name': ['पूरा नाम', 'પૂરું નામ'],
  email: ['ईमेल', 'ઇમેઇલ'],
  occupation: ['व्यवसाय', 'વ્યવસાય'],
  qualification: ['शैक्षणिक योग्यता', 'શૈક્ષણિક લાયકાત'],
  'contact no.': ['संपर्क नंबर', 'સંપર્ક નંબર'],
  'primary contact no.': ['प्राथमिक संपर्क नंबर', 'પ્રાથમિક સંપર્ક નંબર'],
  'secondary contact no.': ['वैकल्पिक संपर्क नंबर', 'વૈકલ્પિક સંપર્ક નંબર'],
  'primary email': ['प्राथमिक ईमेल', 'પ્રાથમિક ઇમેઇલ'],
  designation: ['पद', 'પદ'],
  organization: ['संस्था', 'સંસ્થા'],
  'aadhaar no.': ['आधार नंबर', 'આધાર નંબર'],
  'pan no.': ['पैन नंबर', 'પાન નંબર'],
  'pen no.': ['पीईएन नंबर', 'પીઈએન નંબર'],
  'appar id': ['अपार आईडी', 'અપાર આઈડી'],
  'birth place': ['जन्म स्थान', 'જન્મ સ્થળ'],
  'family caste': ['परिवार की जाति', 'પરિવારની જાતિ'],
  'caste category': ['जाति वर्ग', 'જાતિ વર્ગ'],
  category: ['वर्ग', 'વર્ગ'],
  'bpl student': ['बीपीएल विद्यार्थी', 'બીપીએલ વિદ્યાર્થી'],
  'person with disability': ['दिव्यांग व्यक्ति', 'દિવ્યાંગ વ્યક્તિ'],
  'single parent child': ['एकल अभिभावक की संतान', 'એકલ વાલીનું બાળક'],
  'emergency contact no.': ['आपातकालीन संपर्क नंबर', 'આપાતકાલીન સંપર્ક નંબર'],
  'emergency relative name': ['आपातकालीन संबंधी का नाम', 'આપાતકાલીન સંબંધીનું નામ'],
  'emergency relation': ['आपातकालीन संपर्क से संबंध', 'આપાતકાલીન સંપર્ક સાથેનો સંબંધ'],
  'previous school': ['पिछला विद्यालय', 'અગાઉની શાળા'],
  'last class passed': ['अंतिम उत्तीर्ण कक्षा', 'છેલ્લું પાસ કરેલું ધોરણ'],
  'transfer certificate no.': ['स्थानांतरण प्रमाणपत्र नंबर', 'શાળા છોડવાના પ્રમાણપત્રનો નંબર'],
  'building no./flat/house no.': ['भवन नंबर/फ़्लैट/मकान नंबर', 'બિલ્ડિંગ નંબર/ફ્લેટ/મકાન નંબર'],
  'area/locality/road name': ['क्षेत्र/मोहल्ला/सड़क का नाम', 'વિસ્તાર/શેરી/રસ્તાનું નામ'],
  'academic year': ['शैक्षणिक वर्ष', 'શૈક્ષણિક વર્ષ'],
  class: ['कक्षा', 'ધોરણ'],
  board: ['बोर्ड', 'બોર્ડ'],
  medium: ['माध्यम', 'માધ્યમ'],
  landmark: ['नज़दीकी पहचान स्थल', 'નજીકનું ઓળખ સ્થળ'],
  'last class completed': ['अंतिम पूर्ण की गई कक्षा', 'છેલ્લું પૂર્ણ કરેલું ધોરણ'],
  'emergency phone': ['आपातकालीन फ़ोन नंबर', 'આપાતકાલીન ફોન નંબર'],
  'primary phone': ['प्राथमिक फ़ोन नंबर', 'પ્રાથમિક ફોન નંબર'],
  'alternate phone': ['वैकल्पिक फ़ोन नंबर', 'વૈકલ્પિક ફોન નંબર'],
  'contact name': ['संपर्क का नाम', 'સંપર્કનું નામ'],
  relationship: ['संबंध', 'સંબંધ'],
  general: ['सामान्य', 'સામાન્ય'],
  obc: ['अन्य पिछड़ा वर्ग', 'અન્ય પછાત વર્ગ'],
  sc: ['अनुसूचित जाति', 'અનુસૂચિત જાતિ'],
  st: ['अनुसूचित जनजाति', 'અનુસૂચિત જનજાતિ'],
  ews: ['आर्थिक रूप से कमज़ोर वर्ग', 'આર્થિક રીતે નબળો વર્ગ'],
};

export function catalogueTranslation(
  label: string
): Record<string, AdmissionFormTranslation> | undefined {
  const source = label.trim().toLowerCase();
  const entryInstruction = /^(?:please\s+)?enter\s+/.exec(source);
  const normalized = source
    .replace(/^(?:please\s+)?enter\s+/, '')
    .replace(/['’]s\b/g, '')
    .replace(/^(father|mother|guardian|parent|doctor)s /, '$1 ')
    .replace(/^(father|mother|guardian|student) (mobile) number$/, '$1 $2')
    .replace(/^(father|mother|guardian|parent|student) email address$/, '$1 email')
    .replace(/^applicant /, 'student ')
    .replace(/\s+/g, ' ');
  const text = copy[normalized];
  if (!text || !Object.hasOwn(copy, normalized)) return undefined;
  if (entryInstruction) {
    return {
      hi: { label: `${text[0]} दर्ज करें` },
      gu: { label: `${text[1]} દાખલ કરો` },
    };
  }
  return { hi: { label: text[0] }, gu: { label: text[1] } };
}

/** Populate recognized linked questions while preserving authored translations. */
export function withCatalogueFieldTranslations(field: AdmissionFormField): AdmissionFormField {
  if (field.bindingType !== 0 || field.inheritedFrom) return field;
  const defaults = catalogueTranslation(field.label);
  const choices = parseEditableAdmissionChoices(field.optionsJson).choices;
  const translations = { ...field.translations };
  for (const language of ['hi', 'gu']) {
    const existing = translations[language];
    const labels = { ...existing?.choices };
    for (const choice of choices) {
      const label =
        catalogueTranslation(choice.label)?.[language]?.label ??
        (/^(?:A|B|AB|O)[+-]$/.test(choice.label) ? choice.label : undefined);
      if (label && !labels[choice.value]) labels[choice.value] = label;
    }
    const label = existing?.label || defaults?.[language]?.label;
    const placeholder =
      existing?.placeholder || catalogueTranslation(field.placeholder ?? '')?.[language]?.label;
    if (label || placeholder || Object.keys(labels).length) {
      translations[language] = {
        ...existing,
        ...(label && { label }),
        ...(placeholder && { placeholder }),
        ...(Object.keys(labels).length && { choices: labels }),
      };
    }
  }
  return Object.keys(translations).length ? { ...field, translations } : field;
}
