// Hover hints on the English of a "translate into Japanese" prompt (Bunkei
// drill, Sentences page): hover or tap an English word to see a Japanese
// word for it. Words are looked up in the JLPT vocabulary list
// (vocabulary-data.js) after reducing them to a base form (breaking → break,
// scolded → scold, broke → break, toys → toy), plus any word pairs the page
// passes in. When the answer sentence is known, the Japanese word it
// actually uses wins — so "breaking" shows 壊す, not another word for break —
// and other matches are marked as only a dictionary suggestion. Grammar
// words (I, the, after, can…) get no hint: they map to the pattern, not a
// word.
//
//   EnHover.render(el, english, { ja, kana, words })
//     ja, kana   the answer sentence (plain text, and all in kana)
//     words      extra pairs [{ ja, kana, en, meaning }] for this sentence
//
// lookup() and baseForms() are pure and exported for test_en_hover.js.
(function (global) {
  'use strict';

  const STOP = new Set(('i me my mine myself you your yours he him his she her hers it its we us our they them their '
    + 'a an the this that these those there here to of in on at by for with from into onto about as and or but so '
    + 'is am are was were be been being do does did done have has had having will would can could should shall may might must '
    + 'doing not no nt t s d ll ve re m let lets please very too also just then than if when while after before because until since '
    + 'what who where why how which every each some any all one ones off up out over again more most much many').split(' '));

  const IRREGULAR = {
    broke: 'break', broken: 'break', got: 'get', gotten: 'get', went: 'go', gone: 'go', ate: 'eat', eaten: 'eat',
    saw: 'see', seen: 'see', came: 'come', took: 'take', taken: 'take', gave: 'give', given: 'give', made: 'make',
    bought: 'buy', brought: 'bring', thought: 'think', taught: 'teach', caught: 'catch', wrote: 'write',
    written: 'write', spoke: 'speak', spoken: 'speak', told: 'tell', said: 'say', found: 'find', left: 'leave',
    felt: 'feel', met: 'meet', sat: 'sit', stood: 'stand', ran: 'run', swam: 'swim', swum: 'swim', sang: 'sing',
    sung: 'sing', drank: 'drink', drunk: 'drink', drove: 'drive', driven: 'drive', rode: 'ride', ridden: 'ride',
    forgot: 'forget', forgotten: 'forget', began: 'begin', begun: 'begin', chose: 'choose', chosen: 'choose',
    fell: 'fall', fallen: 'fall', knew: 'know', known: 'know', slept: 'sleep', kept: 'keep', lost: 'lose',
    paid: 'pay', sent: 'send', spent: 'spend', built: 'build', understood: 'understand', woke: 'wake',
    woken: 'wake', wore: 'wear', worn: 'wear', threw: 'throw', thrown: 'throw', grew: 'grow', grown: 'grow',
    hung: 'hang', lent: 'lend', sold: 'sell', shot: 'shoot', fought: 'fight', bit: 'bite', hid: 'hide', led: 'lead', meant: 'mean', dug: 'dig', held: 'hold', stole: 'steal', stolen: 'steal', drew: 'draw', drawn: 'draw',
    flew: 'fly', flown: 'fly', heard: 'hear', became: 'become', put: 'put', cut: 'cut', hit: 'hit', shut: 'shut',
    children: 'child', men: 'man', women: 'woman', people: 'person', feet: 'foot', teeth: 'tooth', mice: 'mouse',
    better: 'good', best: 'good', worse: 'bad', worst: 'bad', mum: 'mother', mom: 'mother', dad: 'father',
  };

  // Verbs so loose in English that a dictionary guess would mislead: they
  // only get a hint when the answer sentence has the word.
  const NO_GUESS = new Set(['get', 'make', 'take', 'put', 'keep', 'turn', 'set', 'go', 'come', 'have', 'give', 'look', 'run', 'touch', 'once', 'way', 'thing', 'time', 'wish', 'try', 'seem', 'plan', 'hope', 'able', 'use', 'mind', 'like', 'sure', 'bit', 'little',
    // …and words that are mostly grammar in a sentence (〜ても, 〜ないで,
    // 〜ことにする), where a dictionary word would mislead.
    'down', 'better', 'even', 'though', 'never', 'ever', 'matter', 'point', 'rule', 'sound', 'without', 'well', 'lot', 'around', 'away', 'along', 'yet']);

  // A word after these words is part of a set phrase and gets no hint of its
  // own ("what's wrong" is どうした, "how long" どのぐらい, "if only" 〜のに).
  const NO_HINT_AFTER = {
    time: /^part$/, wrong: /^what's$/, better: /^(like|you'd|had)$/, long: /^how$/, old: /^how$/, much: /^how$/, many: /^how$/, far: /^how$/, only: /^if$/,
  };

  // Common phrases, as one hint each.
  const PHRASES = [
    ['get in touch', '連絡する', 'れんらくする', 'to get in touch, to contact'], ['get up', '起きる', 'おきる', 'to get up'],
    ['get on', '乗る', 'のる', 'to get on (a train…)'], ['get off', '降りる', 'おりる', 'to get off'],
    ['take off', '脱ぐ', 'ぬぐ', 'to take off (clothes)'], ['put on', '着る', 'きる', 'to put on (clothes)'],
    ['look for', '探す', 'さがす', 'to look for'], ['look after', '世話をする', 'せわをする', 'to look after'],
    ['take a bath', 'お風呂に入る', 'おふろにはいる', 'to take a bath'], ['take a picture', '写真を撮る', 'しゃしんをとる', 'to take a picture'],
    ['take a photo', '写真を撮る', 'しゃしんをとる', 'to take a photo'], ['go home', '帰る', 'かえる', 'to go home'],
    ['broken into', '入る', 'はいる', 'to break into (a house)'], ['broke into', '入る', 'はいる', 'to break into (a house)'],
    ['hot spring', '温泉', 'おんせん', 'a hot spring'],
    ['fell asleep', '寝る', 'ねる', 'to fall asleep'], ['fall asleep', '寝る', 'ねる', 'to fall asleep'],
    ['come back', '戻る', 'もどる', 'to come back'], ['turn on', 'つける', 'つける', 'to turn on'], ['turn off', '消す', 'けす', 'to turn off'],
    ['watch', '見る', 'みる', 'to watch'], ['listen', '聞く', 'きく', 'to listen'], ['phone', '電話', 'でんわ', 'phone, to phone'],
    ['right now', '今', 'いま', 'right now'], ['every day', '毎日', 'まいにち', 'every day'], ['tomorrow', '明日', 'あした', 'tomorrow'],
  ].map(([en, ja, kana, meaning]) => ({ en, entry: { ja, kana, meaning, level: 'n5', verb: /^to /.test(meaning) } }));

  // Names, languages and places the vocabulary list doesn't spell out.
  const NAMES = [
    ['Japanese', '日本語', 'にほんご', 'Japanese (language)'], ['Japanese', '日本人', 'にほんじん', 'a Japanese person'],
    ['Japan', '日本', 'にほん', 'Japan'], ['English', '英語', 'えいご', 'English (language)'],
    ['Chinese', '中国語', 'ちゅうごくご', 'Chinese (language)'], ['China', '中国', 'ちゅうごく', 'China'],
    ['Korean', '韓国語', 'かんこくご', 'Korean (language)'], ['Korea', '韓国', 'かんこく', 'Korea'],
    ['America', 'アメリカ', 'アメリカ', 'America'], ['American', 'アメリカ人', 'アメリカじん', 'an American'],
    ['Tokyo', '東京', 'とうきょう', 'Tokyo'], ['Kyoto', '京都', 'きょうと', 'Kyoto'], ['Osaka', '大阪', 'おおさか', 'Osaka'],
    ['France', 'フランス', 'フランス', 'France'], ['French', 'フランス語', 'フランスご', 'French (language)'],
    ['kanji', '漢字', 'かんじ', 'kanji'], ['hiragana', 'ひらがな', 'ひらがな', 'hiragana'], ['katakana', 'カタカナ', 'カタカナ', 'katakana'],
  ].map(([en, ja, kana, meaning]) => ({ en: en.toLowerCase(), entry: { ja, kana, meaning, level: 'n5' } }));

  // The forms a word could have come from: itself, an irregular base, and
  // what is left after taking off -s / -es / -ies, -ed / -d / -ied, -ing,
  // -er / -est and -ly (undoubling a final consonant, or putting back an e).
  function baseForms(word) {
    const w = word.toLowerCase();
    const out = [w];
    const add = x => { if (x && x.length > 1 && !out.includes(x)) out.push(x); };
    if (IRREGULAR[w]) add(IRREGULAR[w]);
    const undouble = x => (/([bcdfgklmnprstvz])\1$/.test(x) ? x.slice(0, -1) : null);
    for (const [end, repl] of [['ies', 'y'], ['ied', 'y'], ['ves', 'f'], ['es', ''], ['s', ''], ['ed', ''], ['ed', 'e'], ['d', ''],
      ['ing', ''], ['ing', 'e'], ['iest', 'y'], ['ier', 'y'], ['est', ''], ['er', ''], ['est', 'e'], ['er', 'e'], ['ly', ''], ['ily', 'y']]) {
      if (w.length > end.length + 1 && w.endsWith(end)) {
        const stem = w.slice(0, -end.length) + repl;
        add(stem);
        if (!repl) add(undouble(stem));
      }
    }
    return out;
  }

  // The English words a meaning can be looked up by, as [key, exact, others]:
  // "To break, to break down" gives break (exact), "break down" (exact) and
  // down, whose others (["break"]) are the rest of its phrase. The last word
  // of a phrase has no others: it is what the phrase is ("old woman" is a
  // woman, "to become dirty" is dirty), where "lose" alone is not "lose heart".
  function keysOf(meaning) {
    const out = [];
    String(meaning).toLowerCase().replace(/\([^)]*\)/g, ' ').split(/[,;/]/).forEach(phrase => {
      const words = phrase.replace(/[^a-z' -]/g, ' ').trim().replace(/^(to|a|an|the)\s+/, '').split(/\s+/).filter(Boolean);
      if (!words.length) return;
      if (words.length === 1) out.push([words[0], true]);
      else {
        if (words.length <= 3) out.push([words.join(' '), true]); // "every day" → 毎日
        const content = words.filter(x => !STOP.has(x));
        content.forEach((x, i) => out.push([x, false, i === content.length - 1 ? [] : content.filter(y => y !== x)]));
      }
    });
    return out;
  }

  // English word → vocabulary entries whose meaning uses it. A meaning like
  // "To break, to break down" gives the phrases "break" and "break down";
  // an entry scores higher when the word is a whole phrase on its own.
  let INDEX = null;
  function index() {
    if (INDEX) return INDEX;
    INDEX = new Map();
    const put = (key, entry, exact, others) => {
      if (!INDEX.has(key)) INDEX.set(key, []);
      const list = INDEX.get(key);
      const had = list.find(x => x.entry === entry);
      if (had) { if (exact && !had.exact) Object.assign(had, { exact, others }); }
      else list.push({ entry, exact, others });
    };
    const data = global.VOCAB_DATA || {};
    Object.keys(data).forEach(level => (data[level] || []).forEach(e => {
      const entry = { ja: e.kanji, kana: e.kana, meaning: e.meaning, level, verb: /^to\s/i.test(e.meaning) };
      keysOf(e.meaning).forEach(([key, exact, others]) => put(key, entry, exact, others));
    }));
    NAMES.forEach(({ en, entry }) => put(en, entry, true));
    PHRASES.forEach(({ en, entry }) => put(en, entry, true));
    return INDEX;
  }

  // The kana a verb or adjective's last kana turns into when it conjugates.
  const ROWS = {
    う: 'わいうえおっ', く: 'かきくけこい', ぐ: 'がぎぐげごい', す: 'さしすせそ', つ: 'たちつてとっ',
    ぬ: 'なにぬねのん', ぶ: 'ばびぶべぼん', む: 'まみむめもん', る: 'らりるれろっ', い: 'いかくけ',
  };

  // Does the answer sentence use this Japanese word? Kanji words count when
  // their kanji part is there (壊す in 壊して, 叱る in 叱られました); kana words
  // when the kana is (おもちゃ), or their reading appears in the sentence's kana.
  function usedIn(entry, ja, kana) {
    if (!ja && !kana) return false;
    const word = entry.ja || '';
    if (word && ja && ja.includes(word)) return true;
    const head = word.match(/^[㐀-䶿一-鿿々〆ヶ]+/);
    if (head && ja) {
      // A kanji word with okurigana, as a conjugated verb or adjective: the
      // kanji plus its okurigana up to the last kana (壊れる → 壊れ, 食べる →
      // 食べ), or for one kana the kanji plus any form of it (叱る → 叱ら…,
      // 壊す → 壊し…), so 壊れる doesn't match 壊して.
      const oku = word.slice(head[0].length);
      if (!/^[ぁ-ゖ]+$/.test(oku)) return false; // a compound (飲み物): only whole
      if (oku.length >= 2 && ja.includes(head[0] + oku.slice(0, -1))) return true;
      if (oku.length === 1) {
        const row = ROWS[oku] || oku;
        for (let i = 0; i < ja.length; i++) {
          if (ja.startsWith(head[0], i) && row.includes(ja[i + head[0].length] || '')) return true;
        }
      }
    }
    const reading = entry.kana || '';
    if (reading.length >= 2 && kana) {
      const stem = /[うくぐすつぬぶむる]$/.test(reading) && reading.length > 2 ? reading.slice(0, -1) : reading;
      if (!/[㐀-䶿一-鿿]/.test(word) && kana.includes(stem)) return true;
    }
    return false;
  }

  // Does a meaning say this English word? ("Pretty, clean" says clean.)
  const says = (meaning, form) => keysOf(meaning).some(([key]) => key === form || (!key.includes(' ') && baseForms(key).includes(form)));

  // Does the sentence's word list (its words in dictionary form, from a
  // tokenizer) have this entry? 止める read とめる is not 止める read やめる,
  // and くれる (give) is not 暮れる, so a word written in kana counts for
  // another word read the same only when its own meaning says the English.
  function inVocab(entry, vocab, form) {
    return vocab.some(v => (v.ja === entry.ja && (!v.kana || !entry.kana || v.kana === entry.kana))
      || (v.ja === entry.kana && v.ja !== entry.ja && !/[㐀-䶿一-鿿]/.test(v.ja) && (!form || says(v.meaning, form)))
      || v.ja + 'する' === entry.ja
      // The same word spelt another way: 晩ご飯 / 晩御飯, 終わる / 終る.
      || (v.kana && v.kana === entry.kana && [...v.ja].some(c => /[㐀-䶿一-鿿]/.test(c) && entry.ja.includes(c))));
  }

  // English → Japanese words that mean it in a sense the vocabulary list
  // leaves out ("park" a car is 止める, "call" someone 電話する). Only used
  // when the answer has the word, so they never become a dictionary guess.
  const SENSES = {
    park: ['止める', '駐車'], last: ['先週', '先月', '去年', '昨夜', '最後'], free: ['暇', '無料'], major: ['専攻', '専門'],
    president: ['社長', '大統領'], sorry: ['すみません', 'ごめんなさい', 'ごめん', '申し訳'], water: ['お湯', '湯', '水'],
    late: ['遅刻', '遅れる', '遅い'], leave: ['忘れる', '出る', '出かける'], right: ['そう', '右', 'すぐ'], book: ['予約'], reserve: ['予約'], drive: ['運転'],
    wear: ['着る', 'かける', 'はく', 'かぶる', 'する'], 'put on': ['化粧', '着る', 'はく', 'かぶる', 'かける'],
    problem: ['困る'], trouble: ['困る'], anything: ['何も', '何か'], anywhere: ['どこにも', 'どこか'],
    someone: ['誰か', '人'], stranger: ['知らない'], arrive: ['いらっしゃる', '参る', '着く'], ask: ['伺う', '聞く'],
    attend: ['出る', '出席', '参る'], japanese: ['日本'], 'in the future': ['将来'], beautiful: ['きれい', '美しい'], bed: ['寝る', '休む'], asleep: ['寝る'],
    better: ['元気', '上手', 'いい', 'よく', '治る'], bottle: ['本'], cup: ['杯'], night: ['泊'], floor: ['階'],
    "o'clock": ['時'], minute: ['分'], hour: ['時間'], year: ['年生', '歳', '年'], first: ['一'], second: ['二'],
    third: ['三'], fourth: ['四'], break: ['休み', '別れる', '壊す', '壊れる', '割る'], car: ['自動車', '車'],
    careful: ['気をつける'], 'come from': ['いらっしゃる', '出身'], cost: ['かかる'], crack: ['割る'],
    decide: ['決まる', '決める'], decoration: ['飾る'], feel: ['元気', '気持ち', '気分'], feeling: ['元気', '気持ち', '落ち込む'],
    finish: ['終わる', 'しまう'], food: ['料理', '食べ物'], foot: ['歩く'], funny: ['面白い'],
    'get better': ['上手', '元気', '治る'], 'get to': ['行き方', '着く'], 'go home': ['帰る', '帰り'], hard: ['無理'],
    headache: ['頭', '痛い'], home: ['家', 'うち', 'お宅', '休む'], 'in front of': ['前'], future: ['将来'],
    invite: ['招待', '誘う'], job: ['就職', 'アルバイト', '仕事'], know: ['分かる', '存じる', 'ご存知', '知る'],
    korean: ['韓国人', '韓国語'], letter: ['状', '手紙'], lively: ['にぎやか'], medicine: ['薬'],
    miss: ['休む'], skip: ['サボる', '休む'], moment: ['ちょっと', '少々'], mr: ['さん'], ms: ['さん'], mrs: ['さん'],
    name: ['名前', '申す'], package: ['荷物'], part: ['アルバイト'], phone: ['スマホ', '電話', '携帯'],
    play: ['弾く', '遊ぶ', 'する'], push: ['無理'], quick: ['早い'], read: ['拝見', '読む'], receive: ['頂く', 'いただく', 'もらう'],
    restroom: ['トイレ', 'お手洗い'], say: ['おっしゃる', '申す', '言う'], save: ['溜める', '貯める', 'ためる'], seat: ['座る', '席'],
    see: ['ご覧', '見る', '会う'], show: ['教える', '案内', '見せる'], sing: ['歌'], singer: ['歌手', '歌'], smart: ['頭'],
    smoke: ['吸う', 'たばこ'], sometime: ['今度', 'いつか'], soon: ['早く', 'すぐ', 'そろそろ'], start: ['始まる', '始める'],
    stay: ['泊', '泊まる', 'いる', '休む'], student: ['年生', '学生'], 'take a bath': ['お風呂'], 'take a photo': ['写真'],
    'that over there': ['あれ', 'あの'], thin: ['痩せる'], trash: ['ゴミ', 'ごみ'], visit: ['伺う', '訪ねる'],
    want: ['ほしい', '欲しい'], talk: ['電話', '話す'], work: ['アルバイト', '勤める', '働く'], good: ['おいしい', 'いい'],
    nice: ['いい'], meet: ['お目にかかる', '会う'], cook: ['料理'], clean: ['掃除', 'きれい'], call: ['電話', '呼ぶ'],
    cold: ['風邪', '寒い', '冷たい'], rain: ['雨'], help: ['手伝う', '取る'], study: ['留学', '勉強'], lessons: ['習う'], lesson: ['習う'],
    luggage: ['荷物'], money: ['お金', '小遣い'], marry: ['結婚'], married: ['結婚'], graduate: ['卒業', '大学院'],
    hamburger: ['ハンバーガー'], ride: ['送る', '乗る'], treat: ['おごる'], threw: ['する'], throw: ['捨てる'],
    expensive: ['高い'], cheap: ['安い'], hot: ['温泉', '暑い', '熱い'], spring: ['温泉'], cough: ['せき', '咳'], throat: ['のど', '喉'],
    nurse: ['看護師'], office: ['会社', '研究室', '事務所'], ticket: ['チケット'], soup: ['汁'], bullet: ['新幹線'], train: ['電車', '新幹線'],
    convenience: ['コンビニ'], store: ['コンビニ', '店'], air: ['エアコン'], conditioner: ['エアコン'], diet: ['ダイエット'],
    copy: ['コピー'], copies: ['コピー'], material: ['資料'], document: ['書類'], move: ['引っ越す', '感動'], cute: ['かわいい'],
    delicious: ['おいしい'], dislike: ['きらい'], depressed: ['落ち込む'], fight: ['喧嘩', 'けんか'], noisy: ['うるさい'],
    nervous: ['緊張'], pass: ['合格'], volume: ['音'], glasses: ['メガネ', '眼鏡'], model: ['モデル'], plane: ['飛行機'],
    usually: ['たいてい', 'いつも'], probably: ['でしょう', 'たぶん', '多分'], sometimes: ['ときどき', '時々'], small: ['狭い', '小さい'],
    kind: ['親切', '優しい'], explain: ['説明'], consult: ['相談'], pickpocket: ['する'], cut: ['切る', '短く'],
  };

  // Is the word a verb or a noun here? Judged from the word before it only
  // where that is clear: "don't park" is a verb, "the park" a noun.
  function role(prev) {
    const p = String(prev).toLowerCase();
    if (/^(don't|dont|doesn't|didn't|won't|can't|cannot|can|could|will|would|should|must|might|please|let's|i|we|they|never|always|often|usually|sometimes)$/.test(p)) return 'verb';
    if (/^(a|an|the|my|your|his|our|their|its|this|these|those|some|any|no)$/.test(p)) return 'noun';
    return '';
  }

  // Japanese words for one English word: { found: [...] } in the sentence,
  // or { suggested: [...] } from the dictionary. sentence.vocab, when given,
  // is the answer's words in dictionary form ({ ja, kana, meaning, pos }):
  // what the answer uses is then known exactly, and its own meanings count
  // too.
  const PARTICIPLE = new Set(Object.keys(IRREGULAR).filter(w => /en$|[^e]t$|ne$|wn$|ung$|uck$/.test(w)));
  function lookup(word, sentence = {}, next = '', prev = '') {
    const clean = String(word).toLowerCase().replace(/[^a-z' ]/g, '').replace(/n't$/, '').replace(/'(s|m|re|ve|ll|d)$/, '');
    if (!clean) return null;
    // The sentence's own pairs come first, even for words that are usually
    // grammar ("her" → 彼女, "here" → ここ, "have" a pet → 飼う).
    const own = (sentence.words || []).filter(w => String(w.en).toLowerCase().split(/[\s/]+/).some(x => baseForms(clean).includes(x)));
    if (own.length && !(/^(get|got|make|made|let)$/.test(clean) && /^(to|me|him|her|them|us)$|ed$/i.test(next))) {
      return { found: own.map(w => ({ ja: w.ja, kana: w.kana, meaning: w.meaning || w.en })).slice(0, 2) };
    }
    if (STOP.has(clean)) return null;
    if (clean === 'right' && /^now$/i.test(next)) return null; // "right now" is just now
    if (NO_HINT_AFTER[clean] && NO_HINT_AFTER[clean].test(String(prev).toLowerCase())) return null;
    if (/^want(s|ed|ing)?$/.test(clean) && /^to$/i.test(next)) return null; // "want to" is 〜たい
    if (/^(left|leave|leaves)$/.test(clean) && /^(open|on|off)$/i.test(next)) return null; // "left open" is 〜てある
    if (/^start(s|ed|ing)?$/.test(clean) && /^(next|from|tomorrow|today|this)$/i.test(next)) return null; // "starting next week" is 〜から
    if (/^(make|made|makes|making|let|lets)$/.test(clean) && /^(to|me|him|her|them|us)$/i.test(next)) return null; // causative
    // "got scolded", "get lost": get as a passive or a change, not a word.
    const n = String(next).toLowerCase();
    if (/^(get|gets|got|gotten|getting)$/.test(clean) && (/ed$/.test(n) || PARTICIPLE.has(n) || /^(lost|married|up|better|worse|tired|angry|sick|hurt)$/.test(n))) return null;
    const forms = clean.includes(' ') ? [clean] : baseForms(clean).filter(f => !STOP.has(f));
    const ja = sentence.ja || '';
    const kana = sentence.kana || '';
    const vocab = sentence.vocab || null;
    // An entry is in the answer when the answer's word list has it, or its
    // kanji (or reading, for a word spelt otherwise: 晩ご飯 / 晩御飯) are there.
    // With a word list, a dictionary word in kana (あの, よる) must be one of
    // the answer's words in the same sense: its meaning there says the
    // English (the gloss check below) — not just the same kana.
    const KANJI = /[㐀-䶿一-鿿]/;
    const has = (entry, form, trusted) => {
      const e = { ...entry, ja: String(entry.ja).replace(/^～|～$/g, '') };
      if (vocab && !trusted && !form.includes(' ') && /^[ぁ-ゖ]+$/.test(e.ja)) return vocab.some(v => (v.ja === e.ja || v.ja === e.kana || v.kana === e.ja) && says(v.meaning, form));
      if (vocab && inVocab(e, vocab, trusted ? '' : form)) return true;
      if (usedIn(e, ja, kana)) return true;
      if (/^[一二三四五六七八九十百千万]$/.test(e.ja)) return ja.includes(e.ja);
      // A kana word, not inside a longer katakana one (カー in カード).
      if (/^[ぁ-ゖァ-ヺー]{2,}$/.test(e.ja)) return new RegExp(e.ja + '(?![ァ-ヺー])').test(ja);
      return !!(e.kana && e.kana.length >= 3 && kana.includes(e.kana) && [...e.ja].some(c => KANJI.test(c) && ja.includes(c)));
    };
    // Part of a meaning counts only with the rest of its phrase: "lose" is
    // がっかり ("lose heart") only if the English also says heart.
    const enWords = sentence.enWords;
    const whole = others => !enWords || !others || others.every(o => baseForms(o).some(f => enWords.has(f)));
    const hits = [];
    const add = (entry, exact, k, inSentence) => {
      const had = hits.find(h => h.entry.ja === entry.ja && (h.entry.kana === entry.kana || !h.entry.kana || !entry.kana));
      const score = (inSentence ? 100 : 0) + (exact ? 20 : 0) - k * 2 + ({ n5: 6, n4: 4, n3: 2 }[String(entry.level).toLowerCase()] || 0) + (entry.ja.length > 1 ? 1 : 0);
      if (had) { if (score > had.score) Object.assign(had, { score, inSentence: had.inSentence || inSentence, exact: had.exact || exact }); return; }
      hits.push({ entry, score, inSentence, exact });
    };
    forms.forEach((form, k) => {
      (index().get(form) || []).forEach(({ entry, exact, others }) => add(entry, exact, k, (exact || whole(others)) && has(entry, form)));
      (vocab || []).forEach(v => keysOf(v.meaning).forEach(([key, exact, others]) => {
        if (!exact && !whole(others)) return;
        if (key === form || (!key.includes(' ') && baseForms(key).includes(form))) add({ ja: v.ja, kana: v.kana, meaning: v.meaning, level: '', verb: /verb/.test(v.pos || '') }, exact, k, true);
      }));
      (SENSES[form] || []).forEach(jw => {
        const known = (vocab || []).find(v => v.ja === jw) || dictEntry(jw);
        const entry = known ? { ja: jw, kana: known.kana, meaning: known.meaning, level: known.level || '' } : { ja: jw, kana: '', meaning: form, level: '' };
        if (has(entry, form, true)) add(entry, false, k, true);
      });
    });
    if (!hits.length) return null;
    const found = hits.filter(h => h.inSentence);
    if (!found.length) {
      if (forms.some(f => NO_GUESS.has(f))) return null;
      // A dictionary guess must be the right kind of word: no 公園 for
      // "don't park", no 時計 for "I watch".
      const r = role(prev);
      // Nor only part of a phrase: no 育てる ("to bring up") for "bring".
      const fit = hits.filter(h => h.exact && (!r || (r === 'verb') === !!h.entry.verb));
      if (!fit.length) return null;
      fit.sort((a, b) => b.score - a.score);
      return { suggested: pick(fit) };
    }
    found.sort((a, b) => b.score - a.score);
    return { found: pick(found) };
  }
  const pick = list => list.map(h => h.entry).filter((e, i, all) => all.findIndex(x => x.ja === e.ja) === i).slice(0, 2);

  // The vocabulary entry for a Japanese word, if the list has it.
  function dictEntry(jw) {
    const data = global.VOCAB_DATA || {};
    for (const level of Object.keys(data)) {
      const e = (data[level] || []).find(x => x.kanji === jw);
      if (e) return { kana: e.kana, meaning: e.meaning, level };
    }
    return null;
  }

  // The words of a Sentences line, for sentence.vocab: from SENTENCE_WORDS
  // (sentences-words.js), id '<chapter>:<n>'; particles left out.
  function sentenceVocab(data, id) {
    const line = data && data.lines && data.lines[id];
    if (!line) return null;
    return line.w.filter(p => Array.isArray(p) && data.gloss[p[1]]).map(([, key]) => {
      const [kana, meaning, pos] = data.gloss[key];
      return { ja: key.replace(/\(.*\)$/, ''), kana, meaning, pos };
    }).filter(v => !/particle/i.test(v.pos));
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ─── The page part ─────────────────────────────────────────────────────────

  let tip = null;
  let shownFor = null;

  function tipEl() {
    if (tip) return tip;
    tip = document.createElement('div');
    tip.className = 'en-hover-tip hidden';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    document.addEventListener('click', e => { if (!e.target.closest('.en-word') && !e.target.closest('.en-hover-tip')) hide(); });
    // Follow the word when the page scrolls or resizes.
    const follow = () => { if (shownFor) { if (shownFor.isConnected) show(shownFor); else hide(); } };
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', follow);
    return tip;
  }

  function show(span) {
    const res = span._enHover;
    if (!res) return;
    const t = tipEl();
    const list = res.found || res.suggested;
    t.innerHTML = list.map(e => `<div class="en-hover-row">
        <span class="en-hover-ja" lang="ja">${esc(e.ja)}</span>${e.kana && e.kana !== e.ja ? `<span class="en-hover-kana" lang="ja">${esc(e.kana)}</span>` : ''}
        <span class="en-hover-en">${esc(e.meaning || '')}</span></div>`).join('')
      + (res.found ? '' : '<div class="en-hover-note">Dictionary word — the answer may say it differently</div>');
    t.classList.remove('hidden');
    const r = span.getBoundingClientRect();
    const w = t.offsetWidth;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const above = r.top - t.offsetHeight - 8;
    t.style.left = `${left + window.scrollX}px`;
    t.style.top = `${(above > 8 ? above : r.bottom + 8) + window.scrollY}px`;
    shownFor = span;
    span.classList.add('en-word-on');
  }

  function hide() {
    if (!tip) return;
    tip.classList.add('hidden');
    if (shownFor) shownFor.classList.remove('en-word-on');
    shownFor = null;
  }

  // The English cut into pieces: { text } for plain text, { text, res } for
  // a word (or a phrase of two or three words) with a hint.
  function hints(english, sentence = {}) {
    const out = [];
    const enWords = new Set();
    String(english).toLowerCase().split(/[^a-z']+/).filter(Boolean).forEach(w => baseForms(w).forEach(f => enWords.add(f)));
    sentence = { ...sentence, enWords };
    const text = t => { if (out.length && !out[out.length - 1].res) out[out.length - 1].text += t; else out.push({ text: t }); };
    // Notes in brackets — "(honorific)", "(polite)" — are left as they are.
    String(english).split(/(\([^)]*\))/).forEach(chunk => {
      if (/^\(/.test(chunk)) { text(chunk); return; }
      const parts = chunk.split(/(\b[A-Za-z][A-Za-z']*\b)/);
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (!/^[A-Za-z]/.test(part)) { text(part); continue; }
        // Two or three words that are one entry ("every day" → 毎日, "get in
        // touch" → 連絡する) get one hint.
        let phrase = null, used = 0;
        for (const n of [3, 2]) {
          const ws = [];
          for (let k = 0; k < n; k++) {
            const w = parts[i + 2 * k];
            if (!w || !/^[A-Za-z]/.test(w) || (k && parts[i + 2 * k - 1] !== ' ')) break;
            ws.push(w);
          }
          if (ws.length !== n || !index().has(ws.join(' ').toLowerCase())) continue;
          const r = lookup(ws.join(' ').toLowerCase(), sentence);
          // A guess only for a verb + particle that is surely one: "put on"
          // a coat, not "put on the table".
          const guess = /^(get|take|put|look|turn|go|come)$/i.test(ws[0]) && !(n === 2 && /^(the|this|that)$/i.test(parts[i + 4] || ''));
          if (r && (r.found || n === 3 || guess)) { phrase = r; used = n; break; }
        }
        const res = phrase || lookup(part, sentence, parts[i + 2] || '', parts[i - 2] || '');
        if (!res) { text(part); continue; }
        out.push({ text: phrase ? parts.slice(i, i + 2 * used - 1).join('') : part, res });
        if (phrase) i += 2 * (used - 1);
      }
    });
    return out;
  }

  // Replaces el's text with the English, each word that has a hint wrapped
  // in a focusable span.
  function render(el, english, sentence = {}) {
    if (!el) return;
    hide();
    el.textContent = '';
    hints(english, sentence).forEach(({ text, res }) => {
      if (!res) { el.appendChild(document.createTextNode(text)); return; }
      const span = document.createElement('span');
      span.className = 'en-word' + (res.found ? '' : ' en-word-dict');
      span.textContent = text;
      span.tabIndex = 0;
      span._enHover = res;
      // A mouse shows on hover; a finger shows on tap and hides on a tap
      // elsewhere (touch also fires mouse events, so those are ignored).
      span.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(span); });
      span.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
      span.addEventListener('focus', () => show(span));
      span.addEventListener('blur', hide);
      span.addEventListener('click', e => { e.stopPropagation(); show(span); });
      el.appendChild(span);
    });
  }

  // Kana of furigana HTML (<ruby>漢字<rt>かんじ</rt></ruby>…), for pages
  // whose sentences come as ruby HTML.
  function kanaOfRuby(html) {
    return String(html).replace(/<rp>[^<]*<\/rp>/g, '').replace(/<ruby>[^<]*<rt>([^<]*)<\/rt><\/ruby>/g, '$1').replace(/<[^>]+>/g, '');
  }

  const api = { render, hints, lookup, baseForms, kanaOfRuby, sentenceVocab, hide };
  global.EnHover = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
