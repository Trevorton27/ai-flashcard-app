interface SearchableCard {
    front: string;
    back: string;
}

export const extractReading = (back: string) => {
    const match = back.match(/\((.*?)\)/);
    return match ? match[1] : back;
};

export const extractKanji = (back: string) => {
    return back.split('(')[0].trim();
};

export const matchesSearch = (card: SearchableCard, query: string) => {
    const q = query.trim().toLowerCase();
    return [card.front, extractKanji(card.back), extractReading(card.back)].some((text) =>
        text.toLowerCase().includes(q)
    );
};
