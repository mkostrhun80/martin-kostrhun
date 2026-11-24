import { siteConfig } from './site-config';

export const faqCategories = [
    'Spolupráce',
    'Služby a smlouvy',
    'Oprávnění a praxe',
] as const;

export type FAQCategory = (typeof faqCategories)[number];

export type FAQ = {
    id: string;
    category: FAQCategory;
    question: string;
    answer: string;
    published?: boolean;
    source?: { label: string; href: string };
    cta?: { label: string; href: string; topic?: string };
};
export type Review = {
    id: string;
    displayName: string;
    rating: number;
    text: string;
    createdAt: string;
    verified: boolean;
    featured: boolean;
};
// Publish only owner-approved, consented and verified reviews here.
// Never include email addresses, submission tokens or private client identifiers.
export const approvedReviews: Review[] = [];
export const defaultFAQ: FAQ[] = [
    {
        id: 'sluzby',
        category: 'Služby a smlouvy',
        question: 'S čím mi finanční specialista Martin Kostrhun pomůže?',
        answer: 'Pomáhám s investicemi, hypotékami a financováním bydlení, finančním plánem, životním pojištěním, zajištěním na stáří i podnikatelskými financemi. Jednotlivé oblasti propojuji podle vašich cílů a životní situace.',
        cta: { label: 'Prohlédnout přehled služeb', href: '#sluzby' },
    },
    {
        id: 'zacatek',
        category: 'Spolupráce',
        question: 'Musím už vědět, jakou službu potřebuji?',
        answer: 'Nemusíte. Na úvod společně probereme vaši situaci a cíle. Od nich se odvíjí návrh možností.',
    },
    {
        id: 'schuzka',
        category: 'Spolupráce',
        question: 'Jak probíhá první schůzka?',
        answer: 'Nejdřív potřebuji poznat vaši situaci a plány. Společně si ujasníme, co chcete řešit, a domluvíme další postup.',
        cta: { label: 'Domluvit nezávaznou konzultaci', href: '#kontakt' },
    },
    {
        id: 'odmena',
        category: 'Spolupráce',
        question: 'Kolik stojí první schůzka a jak jste odměňován?',
        answer: 'Úvodní konzultace je nezávazná a slouží k poznání vaší situace a cílů. Před případným sjednáním konkrétní služby či smlouvy vždy předem dostanete jasné informace o způsobu odměňování a všech podmínkách v souladu s pravidly společnosti eDO finance, a.s.',
        cta: { label: 'Domluvit úvodní schůzku', href: '#kontakt', topic: 'Jiné' },
    },
    {
        id: 'priprava',
        category: 'Spolupráce',
        question: 'Co si mám připravit na první schůzku?',
        answer: 'Na úvodní rozhovor nepotřebujete žádné formální podklady — stačí představa o vašich cílech, časovém horizontu a prioritách. Pokud budeme revidovat stávající smlouvy nebo hypotéku, pomohou základní přehledy smluv či parametry úvěru.',
        cta: { label: 'Vybrat termín schůzky', href: '#kontakt' },
    },
    {
        id: 'stavajici-smlouvy',
        category: 'Služby a smlouvy',
        question: 'Můžeme projít i mé stávající smlouvy nebo hypotéku?',
        answer: 'Ano. Společně můžeme projít vaše stávající investice, pojistné smlouvy nebo financování bydlení včetně možností refinancování před koncem fixace a posoudit, zda stále odpovídají vašim současným cílům a rodinné situaci.',
        cta: { label: 'Nechat si projít stávající smlouvy', href: '#kontakt', topic: 'Finanční plán' },
    },
    {
        id: 'online',
        category: 'Spolupráce',
        question: 'Je možné řešit spolupráci online?',
        answer: 'Ano, schůzku můžeme domluvit osobně v Hradci Králové, online nebo telefonicky.',
    },
    {
        id: 'misto',
        category: 'Spolupráce',
        question: 'Kde se můžeme sejít v Hradci Králové?',
        answer: `Osobní schůzku si můžeme domluvit na adrese ${siteConfig.address}, ${siteConfig.city}. Napište na ${siteConfig.email} nebo zavolejte na ${siteConfig.phone} a domluvíme termín.`,
        cta: { label: 'Přejít na kontakt a adresu', href: '#kontakt' },
    },
    {
        id: 'vyber-instituci',
        category: 'Oprávnění a praxe',
        question: 'Spolupracujete pouze s jednou bankou nebo pojišťovnou?',
        answer: 'Nikoliv. Prostřednictvím zázemí společnosti eDO finance, a.s. pracuji s nabídkou široké řady bank, investičních společností a pojišťoven na českém trhu, takže řešení vybíráme podle vaší situace, nikoliv pro jednu jedinou instituci.',
        cta: { label: 'Zobrazit přehled partnerů', href: '#zazemi' },
    },
    {
        id: 'opravneni',
        category: 'Oprávnění a praxe',
        question: 'Jak si ověřím oprávnění k finančnímu zprostředkování?',
        answer: `Působím jako vázaný zástupce eDO finance, a.s. Aktuální registraci a konkrétní rozsah oprávnění si můžete ověřit v registru České národní banky podle jména Martin Kostrhun nebo IČO ${siteConfig.ico}.`,
        source: { label: 'Ověřit v registru ČNB', href: siteConfig.registryUrl },
    },
    {
        id: 'pece',
        category: 'Oprávnění a praxe',
        question: 'Co následuje po sjednání služby?',
        answer: 'Spolupráce podpisem smlouvy nekončí. Součástí mého přístupu je průběžná péče a přizpůsobení plánu změnám ve vašem životě.',
    },
];
