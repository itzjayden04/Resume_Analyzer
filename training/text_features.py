"""Tokeniser shared by training. site/js/nlp.js is its exact JavaScript twin.

If you change a rule here, change it there too, then run `npm test`:
tests/parity.test.js compares the two implementations.
"""
import re

TOKEN = re.compile(r"[a-z][a-z0-9+#]+")  # keeps "c++" and "c#", drops single letters

STOPWORDS = frozenset("""
a about above after again all also am an and any are as at be because been before being below between both but by
can could did do does doing down during each few for from further had has have having he her here hers him his how
i if in into is it its just me more most my no nor not now of off on once only or other our ours out over own same
she should so some such than that the their theirs them then there these they this those through to too under until
up very was we were what when where which while who whom why will with would you your yours
""".split())


def stem(word):
    """Strip common English suffixes so 'audited', 'auditing' and 'audits' meet."""
    if "+" in word or "#" in word or len(word) < 5:
        return word
    if word.endswith("ies"):
        return word[:-3] + "y"
    for suffix in ("ing", "ed", "es", "s"):
        if word.endswith(suffix) and not word.endswith("ss") and len(word) - len(suffix) >= 3:
            word = word[: -len(suffix)]
            break
    return word[:-1] if word.endswith("e") else word


def tokenize(text):
    """Lower-case, split, remove stop words, stem."""
    return [stem(w) for w in TOKEN.findall(text.lower()) if w not in STOPWORDS]
