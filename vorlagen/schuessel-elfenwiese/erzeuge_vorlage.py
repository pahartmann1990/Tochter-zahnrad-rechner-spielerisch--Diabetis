#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Erzeugt die Druckvorlage "Elfenwiese" fuer eine Keramikschuessel.

Schuesselmasse (vom Nutzer gemessen):
  oberer Rand   Durchmesser 13,1 cm
  Mittelkante   Durchmesser 10,0 cm   -> 4,0 cm unter dem Rand
  Boden         Durchmesser  7,0 cm   -> weitere 2,5 cm tiefer

Die Schuessel besteht also aus zwei Kegelstuempfen. Deren Mantelflaechen
werden exakt abgewickelt (Kreisring-Sektoren) und auf A4 in je drei Teile
zerlegt, damit man den Papierring wirklich um die Schuessel legen kann.

Ausgabe: elfenwiese-schuessel.html  (5 Seiten A4 hoch, 1:1)
"""

import math
import os

# --------------------------------------------------------------------------
# 1. GEOMETRIE
# --------------------------------------------------------------------------

R_RAND = 65.5          # mm, Radius oberer Rand
R_MITTE = 50.0         # mm, Radius Mittelkante
R_BODEN = 35.0         # mm, Radius Boden
H_OBEN = 40.0          # mm, Hoehe Rand -> Mitte
H_UNTEN = 25.0         # mm, Hoehe Mitte -> Boden


def kegel(r_oben, r_unten, hoehe):
    """Abwicklung eines Kegelstumpfs -> (mantellinie, r_aussen, r_innen, winkel)."""
    d = r_oben - r_unten
    s = math.hypot(d, hoehe)
    l_aussen = s * r_oben / d          # Abstand Kegelspitze -> oberer Rand
    l_innen = l_aussen - s
    winkel = 360.0 * r_oben / l_aussen  # Oeffnungswinkel der Abwicklung
    return s, l_aussen, l_innen, winkel


S_HIMMEL, LO_HIMMEL, LI_HIMMEL, W_HIMMEL = kegel(R_RAND, R_MITTE, H_OBEN)
S_WIESE, LO_WIESE, LI_WIESE, W_WIESE = kegel(R_MITTE, R_BODEN, H_UNTEN)

TEILE = 3                                  # Anzahl Teilstuecke pro Ring
F_HIMMEL = W_HIMMEL / 360.0                # Azimut (Schuessel) -> Winkel (Abwicklung)
F_WIESE = W_WIESE / 360.0

BAENDER = {
    "himmel": dict(s=S_HIMMEL, lo=LO_HIMMEL, li=LI_HIMMEL, w=W_HIMMEL, f=F_HIMMEL,
                   z0=H_UNTEN, hz=H_OBEN),
    "wiese": dict(s=S_WIESE, lo=LO_WIESE, li=LI_WIESE, w=W_WIESE, f=F_WIESE,
                  z0=0.0, hz=H_UNTEN),
}


def stueck_box(band):
    """Bounding-Box eines Teilstuecks (Breite, Hoehe) in mm."""
    b = BAENDER[band]
    ha = math.radians(b["w"] / TEILE / 2.0)
    breite = 2 * b["lo"] * math.sin(ha)
    hoehe = b["lo"] - b["li"] * math.cos(ha)
    return breite, hoehe


# --------------------------------------------------------------------------
# 2. SVG-HELFER
# --------------------------------------------------------------------------

def f(x):
    return f"{x:.2f}"


def cls(ton, modus):
    """Fuellklasse: Vorschau = Graustufe, Vorlage = weiss mit Kontur."""
    return f"tp{ton}" if modus == "vorschau" else "lnf"


def badge(x, y, n, modus, zeigen=True):
    if modus == "vorschau" or not zeigen:
        return ""
    return (f'<g class="bg"><circle cx="{f(x)}" cy="{f(y)}" r="1.75"/>'
            f'<text x="{f(x)}" y="{f(y + 0.9)}">{n}</text></g>')


def stern(r=7.0, zacken=5, klasse="lnf"):
    pts = []
    for i in range(zacken * 2):
        rad = r if i % 2 == 0 else r * 0.4
        a = math.radians(-90 + i * 180.0 / zacken)
        pts.append(f"{f(rad * math.cos(a))},{f(rad * math.sin(a))}")
    return f'<path class="{klasse}" d="M {" L ".join(pts)} Z"/>'


def spirale(turns=2.7, r0=1.0, r1=9.0, n=110, cx=0.0, cy=0.0):
    pts = []
    for i in range(n + 1):
        t = i / n
        a = t * turns * 2 * math.pi
        r = r0 + (r1 - r0) * t
        pts.append(f"{f(cx + r * math.cos(a))},{f(cy + r * math.sin(a))}")
    return "M " + " L ".join(pts)


# --------------------------------------------------------------------------
# 3. MOTIV-BIBLIOTHEK
#    Jede Funktion liefert fertiges SVG in Millimetern, Bezugspunkt (0,0).
# --------------------------------------------------------------------------

BF_NOM = 92.0   # nominelle Fluegelspannweite in lokalen Einheiten

BF_OBEN = "M 4,-20 C 8,-42 26,-55 40,-47 C 50,-41 48,-16 34,-6 C 24,0 10,-4 4,-4 Z"
BF_UNTEN = "M 4,-3 C 16,-6 33,4 34,17 C 35,29 25,39 15,35 C 6,31 3,17 3,5 Z"
BF_KOERPER = ("M 0,-30 C 5,-28 7,-16 7,-2 C 7,14 4,30 0,36 "
              "C -4,30 -7,14 -7,-2 C -7,-16 -5,-28 0,-30 Z")


def m_schmetterling(groesse=26.0, modus="vorlage", nummern=False, stufe=4):
    """stufe 1..4 = Zeichen-Schritte fuer die Anleitung, 4 = fertig."""
    k = groesse / BF_NOM
    cf, cp, cb = cls(2, modus), cls(3, modus), cls(4, modus)
    teile = []
    if stufe >= 2:
        for sx in (1, -1):
            teile.append(f'<g transform="scale({sx},1)">'
                         f'<path class="{cf}" d="{BF_OBEN}"/></g>')
    if stufe >= 3:
        for sx in (1, -1):
            teile.append(f'<g transform="scale({sx},1)">'
                         f'<path class="{cf}" d="{BF_UNTEN}"/></g>')
    teile.append(f'<path class="{cb}" d="{BF_KOERPER}"/>')
    teile.append(f'<circle class="{cb}" cx="0" cy="-34" r="5.5"/>')
    for sx in (1, -1):
        teile.append(f'<g transform="scale({sx},1)">'
                     f'<path class="ln" d="M 2,-38 C 7,-47 12,-52 19,-56"/>'
                     f'<circle class="{cb}" cx="19" cy="-56" r="2.2"/></g>')
    if stufe >= 4:
        for sx in (1, -1):
            teile.append(
                f'<g transform="scale({sx},1)">'
                f'<circle class="{cp}" cx="24" cy="-32" r="5"/>'
                f'<circle class="{cp}" cx="14" cy="-14" r="2.6"/>'
                f'<circle class="{cp}" cx="19" cy="17" r="4"/>'
                f'<path class="thin" d="M 7,-13 C 15,-30 26,-40 37,-42"/>'
                f'<path class="thin" d="M 6,5 C 14,7 23,15 27,25"/></g>')
    svg = f'<g transform="scale({k:.4f})">{"".join(teile)}</g>'
    if nummern:
        svg += badge(-36 * k, -22 * k, 2, modus)
        svg += badge(0, 17 * k, 4, modus)
    return svg


ELF_NOM = 101.0   # nominelle Gesamthoehe

EL_FLUEGEL_O = "M -4,-33 C -15,-53 -36,-56 -39,-41 C -41,-28 -22,-25 -5,-30 Z"
EL_FLUEGEL_U = "M -4,-26 C -16,-19 -28,-9 -24,1 C -20,9 -8,-3 -3,-17 Z"
EL_KLEID = ("M -8,-31 C -13,-22 -18,-8 -22,4 Q -14,12 -7,4 Q 0,12 7,4 Q 14,12 22,4 "
            "C 18,-8 13,-22 8,-31 Z")
EL_HAARE = ("M -14,-44 C -15,-62 15,-62 14,-44 C 14,-33 16,-25 13,-18 "
            "C 9,-25 9,-34 9,-42 L -9,-42 C -9,-34 -9,-25 -13,-18 "
            "C -16,-25 -14,-33 -14,-44 Z")
EL_PONY = "M -9.5,-48 C -7,-56 7,-56 9.5,-48 C 5,-52 -5,-52 -9.5,-48 Z"


def m_elfe(hoehe=38.0, modus="vorlage", nummern=False, spiegeln=False, stufe=4):
    """stufe 1..4 = Zeichen-Schritte fuer die Anleitung, 4 = fertig."""
    k = hoehe / ELF_NOM
    ck, chaut, ch, cd = cls(2, modus), cls(1, modus), cls(3, modus), cls(4, modus)
    t = []
    if stufe >= 4:      # Fluegel ganz hinten
        for sx in (1, -1):
            t.append(f'<g transform="scale({sx},1)">'
                     f'<path class="{chaut}" d="{EL_FLUEGEL_O}"/>'
                     f'<path class="{chaut}" d="{EL_FLUEGEL_U}"/></g>')
    if stufe >= 3:      # Beine und Schuhe
        t.append('<path class="ln" d="M -6,2 L -6,26"/>'
                 '<path class="ln" d="M 6,2 L 6,26"/>'
                 f'<ellipse class="{cd}" cx="-8" cy="28" rx="5" ry="2.8"/>'
                 f'<ellipse class="{cd}" cx="8" cy="28" rx="5" ry="2.8"/>')
    if stufe >= 2:      # Kleid
        t.append(f'<path class="{ck}" d="{EL_KLEID}"/>'
                 '<path class="thin" d="M -14,-11 L 14,-11"/>'
                 f'<circle class="{ch}" cx="0" cy="-11" r="2.4"/>'
                 '<path class="thin" d="M -9,4 C -6,-8 -3,-20 -2,-30"/>'
                 '<path class="thin" d="M 9,4 C 6,-8 3,-20 2,-30"/>')
    if stufe >= 3:      # Arme
        t.append('<path class="ln" d="M -7,-28 C -16,-31 -24,-38 -28,-47"/>'
                 f'<circle class="{chaut}" cx="-28.5" cy="-47.5" r="3"/>'
                 '<path class="ln" d="M 7,-28 C 15,-25 21,-19 24,-12"/>'
                 f'<circle class="{chaut}" cx="24.5" cy="-11.5" r="3"/>')
    if stufe >= 4:      # Zauberstab
        t.append('<path class="ln" d="M -29,-49 L -35,-57"/>'
                 f'<g transform="translate(-38,-61)">{stern(8, 5, ch)}</g>'
                 f'<g transform="translate(-21,-63) scale(0.45)">{stern(7, 4, cd)}</g>'
                 f'<g transform="translate(-46,-47) scale(0.4)">{stern(7, 4, cd)}</g>')
    # Kopf, Haare, Gesicht (immer)
    t.append(f'<path class="{ch}" d="{EL_HAARE}"/>')
    t.append(f'<circle class="{chaut}" cx="0" cy="-44" r="10"/>')
    t.append(f'<path class="{ch}" d="{EL_PONY}"/>')
    t.append(f'<circle class="{cd}" cx="-3.6" cy="-45" r="1.3"/>'
             f'<circle class="{cd}" cx="3.6" cy="-45" r="1.3"/>'
             '<path class="thin" d="M -4,-39.5 Q 0,-35.5 4,-39.5"/>')
    if stufe >= 4:      # Bluete im Haar
        t.append(f'<g transform="translate(11,-52) scale(0.55)">'
                 f'<circle class="{chaut}" cx="0" cy="-4" r="3"/>'
                 f'<circle class="{chaut}" cx="3.8" cy="-1.2" r="3"/>'
                 f'<circle class="{chaut}" cx="2.4" cy="3.2" r="3"/>'
                 f'<circle class="{chaut}" cx="-2.4" cy="3.2" r="3"/>'
                 f'<circle class="{chaut}" cx="-3.8" cy="-1.2" r="3"/>'
                 f'<circle class="{cd}" cx="0" cy="0" r="1.8"/></g>')
    sp = -1 if spiegeln else 1
    svg = (f'<g transform="translate(0,{f(19.0 * k)}) scale({sp * k:.4f},{k:.4f})">'
           f'{"".join(t)}</g>')
    if nummern:
        svg += badge(0, -3 * k, 2, modus)
        svg += badge(0, -44 * k, 3, modus)
    return svg


BL_NOM = 60.0   # nominelle Hoehe, Standfuss bei y=0


def m_blume(hoehe=19.0, modus="vorlage", blaetter=5, nummern=False):
    k = hoehe / BL_NOM
    cb = cls(1, modus)
    cm = cls(3, modus)
    cl = cls(2, modus)
    petalen = ""
    for i in range(blaetter):
        a = i * 360.0 / blaetter
        petalen += (f'<ellipse class="{cb}" cx="0" cy="-9" rx="5.5" ry="8.5" '
                    f'transform="rotate({f(a)})"/>')
    inhalt = (
        f'<path class="ln" d="M 0,0 C -2,-12 2,-26 0,-38"/>'
        f'<path class="{cl}" d="M 0,-13 C -8,-18 -14,-14 -15,-7 C -9,-4 -2,-7 0,-13 Z"/>'
        f'<path class="{cl}" d="M 0,-24 C 8,-29 14,-25 15,-18 C 9,-15 2,-18 0,-24 Z"/>'
        f'<g transform="translate(0,-42)">{petalen}'
        f'<circle class="{cm}" cx="0" cy="0" r="5"/></g>'
    )
    svg = f'<g transform="scale({k:.4f})">{inhalt}</g>'
    if nummern:
        svg += badge(0, -42 * k, 3, modus)
    return svg


GR_NOM = 22.0


def m_gras(hoehe=14.0, breite=12.0, modus="vorlage"):
    k = hoehe / GR_NOM
    c = cls(2, modus)
    halm = "M 0,0 C 1.2,-8 3,-15 7,-22 C 3.5,-13 2.6,-6 2.6,0 Z"
    specs = [(-0.44, 0.70, -1), (-0.22, 1.00, -1), (-0.04, 0.84, 1),
             (0.18, 1.00, 1), (0.42, 0.64, 1), (0.06, 0.50, -1)]
    out = []
    for fx, s, mir in specs:
        out.append(f'<g transform="translate({f(fx * breite)},0) '
                   f'scale({f(mir * k * s)},{f(k * s)})">'
                   f'<path class="{c}" d="{halm}"/></g>')
    return "".join(out)


KA_NOM = 26.0


def m_kaefer(groesse=10.0, modus="vorlage", nummern=False):
    k = groesse / KA_NOM
    cb = cls(3, modus)
    cd = cls(4, modus)
    beine = "".join(
        f'<path class="thin" d="M {f(x)},{f(y)} L {f(x * 1.5)},{f(y + dy * 1.2)}"/>'
        for x, y, dy in [(-7, -3, -3), (-8, 1, 0), (-7, 5, 3),
                         (7, -3, -3), (8, 1, 0), (7, 5, 3)])
    inhalt = (
        f'{beine}'
        f'<circle class="{cd}" cx="0" cy="-8" r="4.5"/>'
        f'<path class="ln" d="M -2.5,-11 L -5,-15"/><path class="ln" d="M 2.5,-11 L 5,-15"/>'
        f'<ellipse class="{cb}" cx="0" cy="1.5" rx="8.5" ry="9"/>'
        f'<path class="thin" d="M 0,-7 L 0,10.4"/>'
        f'<circle class="{cd}" cx="-4" cy="-2" r="1.7"/>'
        f'<circle class="{cd}" cx="4" cy="-2" r="1.7"/>'
        f'<circle class="{cd}" cx="-4.4" cy="4" r="1.7"/>'
        f'<circle class="{cd}" cx="4.4" cy="4" r="1.7"/>'
    )
    svg = f'<g transform="scale({k:.4f})">{inhalt}</g>'
    if nummern:
        svg += badge(0, 1.5 * k, 3, modus)
    return svg


SN_NOM = 24.0


def m_schnecke(hoehe=13.0, modus="vorlage", nummern=False):
    k = hoehe / SN_NOM
    cf = cls(2, modus)
    cs = cls(1, modus)
    inhalt = (
        f'<g transform="translate(0,-10)">'
        f'<path class="{cf}" d="M -18,6 C -21,-1 -13,-6 -6,-4 L 14,5 '
        f'C 12,10 -13,11 -18,6 Z"/>'
        f'<path class="ln" d="M -16,-4 L -19,-12"/><circle class="{cf}" cx="-19.5" cy="-12.5" r="1.6"/>'
        f'<path class="ln" d="M -11,-5 L -12,-13"/><circle class="{cf}" cx="-12" cy="-13.5" r="1.6"/>'
        f'<circle class="{cs}" cx="2" cy="-4" r="10"/>'
        f'<path class="thin" d="{spirale(2.7, 1.0, 8.6, 110, 2, -4)}"/>'
        f'</g>'
    )
    svg = f'<g transform="scale({k:.4f})">{inhalt}</g>'
    if nummern:
        svg += badge(2 * k, -14 * k, 1, modus)
    return svg


PI_NOM = 29.0


def m_pilz(hoehe=14.0, modus="vorlage", nummern=False):
    k = hoehe / PI_NOM
    ch = cls(3, modus)
    cst = cls(1, modus)
    cp = cls(1, modus)
    inhalt = (
        f'<g transform="translate(0,-13)">'
        f'<path class="{cst}" d="M -4.5,-1 C -5.5,5 -5.5,10 -4.5,13 L 4.5,13 '
        f'C 5.5,10 5.5,5 4.5,-1 Z"/>'
        f'<path class="{ch}" d="M -13,0 C -13,-12 -6,-17 0,-17 C 6,-17 13,-12 13,0 Z"/>'
        f'<circle class="{cp}" cx="-6" cy="-6" r="2.6"/>'
        f'<circle class="{cp}" cx="1" cy="-11" r="2.2"/>'
        f'<circle class="{cp}" cx="7" cy="-5" r="2.4"/>'
        f'</g>'
    )
    svg = f'<g transform="scale({k:.4f})">{inhalt}</g>'
    if nummern:
        svg += badge(0, -22 * k, 3, modus)
    return svg


HZ_NOM = 18.0


def m_herz(groesse=8.0, modus="vorlage"):
    k = groesse / HZ_NOM
    c = cls(2, modus)
    d = ("M 0,9 C -11,1 -11,-8 -4.5,-9 C -1.5,-9.5 0,-7 0,-4.5 "
         "C 0,-7 1.5,-9.5 4.5,-9 C 11,-8 11,1 0,9 Z")
    return f'<g transform="scale({k:.4f})"><path class="{c}" d="{d}"/></g>'


FU_NOM = 12.0


def m_funkeln(groesse=6.0, modus="vorlage"):
    k = groesse / FU_NOM
    c = cls(1, modus)
    d = "M 0,-6 Q 1.1,-1.1 6,0 Q 1.1,1.1 0,6 Q -1.1,1.1 -6,0 Q -1.1,-1.1 0,-6 Z"
    return f'<g transform="scale({k:.4f})"><path class="{c}" d="{d}"/></g>'


MOTIVE = {
    "schmetterling": m_schmetterling,
    "elfe": m_elfe,
    "blume": m_blume,
    "gras": m_gras,
    "kaefer": m_kaefer,
    "schnecke": m_schnecke,
    "pilz": m_pilz,
    "herz": m_herz,
    "funkeln": m_funkeln,
}


# --------------------------------------------------------------------------
# 4. DESIGN: Motive rund um die Schuessel
#    u = Abstand von der Unterkante des Bandes, entlang der Mantellinie (mm)
# --------------------------------------------------------------------------

def masse(typ, groesse):
    """(Breite, Ausdehnung nach oben, nach unten, Ankerart) eines Motivs in mm."""
    tab = {
        "schmetterling": (0.98, 0.64, 0.40, "mitte"),
        "elfe":          (0.87, 0.50, 0.50, "mitte"),
        "blume":         (0.62, 1.00, 0.00, "fuss"),
        "gras":          (1.17, 1.00, 0.00, "fuss"),
        "kaefer":        (1.00, 0.60, 0.44, "mitte"),
        "schnecke":      (1.46, 1.00, 0.00, "fuss"),
        "pilz":          (0.90, 1.00, 0.00, "fuss"),
        "herz":          (1.22, 0.52, 0.52, "mitte"),
        "funkeln":       (1.00, 0.50, 0.50, "mitte"),
    }
    fb, fo, fu, anker = tab[typ]
    return groesse * fb, groesse * fo, groesse * fu, anker


def verteile(elemente, band, start=0.0):
    """Verteilt Motive gleichmaessig ueber die vollen 360 Grad der Schuessel."""
    b = BAENDER[band]
    breiten = []
    for e in elemente:
        w, oben, unten, anker = masse(e["typ"], e["groesse"])
        e["w"], e["h"], e["anker"] = w, oben + unten, anker
        rand = 1.4
        e["u"] = min(max(e["u"], unten + rand), b["s"] - oben - rand)
        u_mitte = e["u"] + (0 if anker == "mitte" else oben / 2)
        r = b["li"] + u_mitte
        breiten.append(math.degrees(w / r) / b["f"])
    gesamt = sum(breiten)
    luecke = (360.0 - gesamt) / len(elemente)
    phi = start
    luecken = []
    for e, w in zip(elemente, breiten):
        phi += luecke / 2
        e["phi"] = (phi + w / 2) % 360.0
        phi += w / 2
        luecken.append(((phi + luecke / 2) % 360.0, luecke))
        phi += w / 2 + luecke / 2
    return gesamt, luecke, luecken


def S(typ, groesse, u, **kw):
    d = dict(typ=typ, groesse=groesse, u=u)
    d.update(kw)
    return d


# ---- Himmelband (oben, 4,0 cm): Elfen, Schmetterlinge, Funkeln --------------
HIMMEL = [
    S("elfe", 36, 21.4),
    S("schmetterling", 26, 31),
    S("schmetterling", 18, 13),
    S("schmetterling", 28, 28),
    S("funkeln", 9, 33),
    S("schmetterling", 22, 32),
    S("schmetterling", 24, 14),
    S("elfe", 36, 21.4, spiegeln=True),
    S("schmetterling", 25, 30),
    S("schmetterling", 17, 13),
    S("schmetterling", 28, 29),
    S("funkeln", 9, 32),
    S("schmetterling", 20, 31),
    S("schmetterling", 23, 14),
]

# ---- Wiesenband (unten, 2,5 cm): Gras, Blumen, Tiere -----------------------
WIESE = [
    S("gras", 15, 0), S("blume", 20, 0), S("gras", 12, 0), S("kaefer", 10, 14),
    S("gras", 17, 0), S("blume", 22, 0), S("gras", 13, 0), S("schnecke", 13, 0),
    S("gras", 16, 0), S("blume", 18, 0), S("gras", 11, 0), S("pilz", 15, 0),
    S("gras", 14, 0), S("blume", 21, 0), S("gras", 16, 0),
]

G_HIMMEL, L_HIMMEL, LUE_HIMMEL = verteile(HIMMEL, "himmel", start=6.0)
G_WIESE, L_WIESE, LUE_WIESE = verteile(WIESE, "wiese", start=4.0)

# Kleine Grasspitzen, die vom Wiesenband ins Himmelband hineinragen
for i, (mitte, weite) in enumerate(LUE_HIMMEL):
    if i % 2 == 0:
        HIMMEL.append(S("gras", 6.5, 0, phi=mitte, w=7.0, h=6.5, anker="fuss"))
for i, (mitte, weite) in enumerate(LUE_HIMMEL):
    if i % 3 == 1:
        HIMMEL.append(S("funkeln", 5, 38, phi=mitte, w=5.0, h=5.0, anker="mitte"))


def motiv_svg(e, modus, nummern_ab=24.0):
    typ, g = e["typ"], e["groesse"]
    nums = modus == "vorlage" and (
        (typ == "schmetterling" and g >= nummern_ab) or typ == "elfe")
    if typ == "elfe":
        return m_elfe(g, modus, nums, e.get("spiegeln", False))
    if typ == "schmetterling":
        return m_schmetterling(g, modus, nums)
    if typ == "blume":
        return m_blume(g, modus)
    if typ == "gras":
        return m_gras(g, g * 0.62, modus)
    if typ == "kaefer":
        return m_kaefer(g, modus)
    if typ == "schnecke":
        return m_schnecke(g, modus)
    if typ == "pilz":
        return m_pilz(g, modus)
    if typ == "herz":
        return m_herz(g, modus)
    return m_funkeln(g, modus)


# --------------------------------------------------------------------------
# 5. SEITEN-BAUSTEINE
# --------------------------------------------------------------------------

def kontrolllinie(x, y, laenge=100.0, text="Kontrolle: diese Linie ist genau 10 cm lang"):
    return (f'<g><path class="cut" d="M {f(x)},{f(y)} L {f(x + laenge)},{f(y)} '
            f'M {f(x)},{f(y - 2)} L {f(x)},{f(y + 2)} '
            f'M {f(x + laenge)},{f(y - 2)} L {f(x + laenge)},{f(y + 2)}"/>'
            f'<text class="mini" x="{f(x + laenge + 3)}" y="{f(y + 1.2)}">{text}</text></g>')


def zeichne_stueck(band, index, x0, y0, modus="vorlage"):
    """Ein ausschneidbares Teilstueck der Abwicklung."""
    b = BAENDER[band]
    pw = b["w"] / TEILE
    ha = math.radians(pw / 2)
    lo, li = b["lo"], b["li"]
    bw, bh = stueck_box(band)
    ax, ay = x0 + bw / 2, y0 + lo          # Lage der Kegelspitze

    p1 = (-lo * math.sin(ha), -lo * math.cos(ha))
    p2 = (lo * math.sin(ha), -lo * math.cos(ha))
    p3 = (li * math.sin(ha), -li * math.cos(ha))
    p4 = (-li * math.sin(ha), -li * math.cos(ha))
    d = (f"M {f(p1[0])},{f(p1[1])} A {f(lo)},{f(lo)} 0 0 1 {f(p2[0])},{f(p2[1])} "
         f"L {f(p3[0])},{f(p3[1])} A {f(li)},{f(li)} 0 0 0 {f(p4[0])},{f(p4[1])} Z")

    cid = f"clip-{band}-{index}"
    motive = MOTIVLISTE[band]
    inner = []
    for e in motive:
        a0 = e["phi"] * b["f"] - (index + 0.5) * pw
        r = b["li"] + (e["u"] if e["anker"] == "mitte" else e["u"])
        for a in (a0, a0 - b["w"], a0 + b["w"]):
            if abs(a) > pw / 2 + 22:
                continue
            inner.append(f'<g transform="rotate({f(a)}) translate(0,{f(-r)})">'
                         f'{motiv_svg(e, modus)}</g>')

    out = [f'<g transform="translate({f(ax)},{f(ay)})">']
    out.append(f'<defs><clipPath id="{cid}"><path d="{d}"/></clipPath></defs>')
    out.append(f'<g clip-path="url(#{cid})">{"".join(inner)}</g>')
    out.append(f'<path class="cut" d="{d}"/>')
    out.append("</g>")
    return "".join(out)


def band_seite(band, titel, unter, hinweis):
    """Eine A4-Seite mit den drei Teilstuecken eines Bandes."""
    bw, bh = stueck_box(band)
    x0 = (190 - bw) / 2
    kopf = 7.0
    abstand = 5.0
    blockh = bh + 6.5
    hoehe = kopf + TEILE * blockh + (TEILE - 1) * abstand + 11
    svg = [f'<svg width="190mm" height="{f(hoehe)}mm" viewBox="0 0 190 {f(hoehe)}">']
    for i in range(TEILE):
        y = kopf + i * (blockh + abstand)
        links = TEILE if i == 0 else i
        rechts = 1 if i == TEILE - 1 else i + 2
        svg.append(f'<text class="teil" x="0" y="{f(y + 4)}">'
                   f'Teil {i + 1} von {TEILE}</text>')
        svg.append(f'<text class="mini" x="190" y="{f(y + 4)}" '
                   f'text-anchor="end">&#9650; Au&#223;enbogen = oben &#183; '
                   f'linke Kante an Teil {links} &#183; '
                   f'rechte Kante an Teil {rechts}</text>')
        svg.append(zeichne_stueck(band, i, x0, y + 6.5))
    svg.append(kontrolllinie(x0, hoehe - 4))
    svg.append("</svg>")
    return (f'<section class="page"><h1>{titel}</h1>'
            f'<p class="lead">{unter}</p>'
            f'<p class="hint">{hinweis}</p>'
            f'{"".join(svg)}</section>')


MOTIVLISTE = {"himmel": HIMMEL, "wiese": WIESE}


# --------------------------------------------------------------------------
# 6. SEITE 1: Massskizze
# --------------------------------------------------------------------------

def masskizze():
    w, h = 190.0, 100.0
    ox, oy = 95.0, 14.0
    kontur = (f"M {f(ox - R_RAND)},{f(oy)} L {f(ox - R_MITTE)},{f(oy + H_OBEN)} "
              f"L {f(ox - R_BODEN)},{f(oy + H_OBEN + H_UNTEN)} "
              f"L {f(ox + R_BODEN)},{f(oy + H_OBEN + H_UNTEN)} "
              f"L {f(ox + R_MITTE)},{f(oy + H_OBEN)} "
              f"L {f(ox + R_RAND)},{f(oy)} Z")
    o = [f'<svg width="190mm" height="{f(h)}mm" viewBox="0 0 190 {f(h)}">']
    o.append(f'<path class="skizze" d="{kontur}"/>')
    o.append(f'<path class="help" d="M {f(ox - R_MITTE)},{f(oy + H_OBEN)} '
             f'L {f(ox + R_MITTE)},{f(oy + H_OBEN)}"/>')

    def massH(y, r, label, oben=True):
        yy = y + (-6 if oben else 6)
        return (f'<path class="mass" d="M {f(ox - r)},{f(yy)} L {f(ox + r)},{f(yy)} '
                f'M {f(ox - r)},{f(yy - 1.8)} L {f(ox - r)},{f(yy + 1.8)} '
                f'M {f(ox + r)},{f(yy - 1.8)} L {f(ox + r)},{f(yy + 1.8)} '
                f'M {f(ox - r)},{f(y)} L {f(ox - r)},{f(yy)} '
                f'M {f(ox + r)},{f(y)} L {f(ox + r)},{f(yy)}"/>'
                f'<text class="masst" x="{f(ox)}" y="{f(yy - 1.6 if oben else yy + 4)}" '
                f'text-anchor="middle">{label}</text>')

    o.append(massH(oy, R_RAND, "&#216; 13,1 cm", True))
    o.append(massH(oy + H_OBEN + H_UNTEN, R_BODEN, "&#216; 7,0 cm", False))
    o.append(f'<text class="masst" x="{f(ox + R_MITTE + 3)}" y="{f(oy + H_OBEN - 1.5)}">'
             f'&#216; 10,0 cm</text>')
    xv = ox + R_RAND + 9
    o.append(f'<path class="mass" d="M {f(xv)},{f(oy)} L {f(xv)},{f(oy + H_OBEN)} '
             f'M {f(xv - 1.8)},{f(oy)} L {f(xv + 1.8)},{f(oy)} '
             f'M {f(xv - 1.8)},{f(oy + H_OBEN)} L {f(xv + 1.8)},{f(oy + H_OBEN)} '
             f'M {f(xv)},{f(oy + H_OBEN)} L {f(xv)},{f(oy + H_OBEN + H_UNTEN)} '
             f'M {f(xv - 1.8)},{f(oy + H_OBEN + H_UNTEN)} '
             f'L {f(xv + 1.8)},{f(oy + H_OBEN + H_UNTEN)}"/>')
    o.append(f'<text class="masst" x="{f(xv + 3)}" y="{f(oy + H_OBEN / 2 + 1)}">'
             f'4,0 cm (Himmel)</text>')
    o.append(f'<text class="masst" x="{f(xv + 3)}" y="{f(oy + H_OBEN + H_UNTEN / 2 + 1)}">'
             f'2,5 cm (Wiese)</text>')
    o.append(f'<text class="mini2" x="{f(ox - R_RAND - 14)}" y="{f(oy + 14)}">Himmel</text>')
    o.append(f'<text class="mini2" x="{f(ox - R_RAND - 14)}" y="{f(oy + 52)}">Wiese</text>')
    o.append('</svg>')
    return "".join(o)


# --------------------------------------------------------------------------
# 7. SEITE 2: Ansicht der fertigen Schuessel
# --------------------------------------------------------------------------

RY_RAND = 13.0


def _radius(z):
    if z >= H_UNTEN:
        return R_MITTE + (z - H_UNTEN) * (R_RAND - R_MITTE) / H_OBEN
    return R_BODEN + z * (R_MITTE - R_BODEN) / H_UNTEN


def ansicht(modus="vorschau", skala=1.0):
    w, h = 190.0, 97.0
    ox, oy = 95.0, 10.0

    def punkt(phi, z):
        r = _radius(z)
        ry = RY_RAND * r / R_RAND
        a = math.radians(phi)
        return (ox + r * math.sin(a), oy + (65 - z) + ry * math.cos(a))

    o = [f'<svg width="190mm" height="{f(h)}mm" viewBox="0 0 190 {f(h)}">']
    # Koerper
    koerper = (f"M {f(ox - R_RAND)},{f(oy)} L {f(ox - R_MITTE)},{f(oy + 25)} "
               f"L {f(ox - R_BODEN)},{f(oy + 65)} "
               f"A {f(R_BODEN)},7 0 0 0 {f(ox + R_BODEN)},{f(oy + 65)} "
               f"L {f(ox + R_MITTE)},{f(oy + 25)} L {f(ox + R_RAND)},{f(oy)} "
               f"A {f(R_RAND)},{f(RY_RAND)} 0 0 0 {f(ox - R_RAND)},{f(oy)} Z")
    o.append(f'<path class="schale" d="{koerper}"/>')
    # Trennlinie Wiese / Himmel
    o.append(f'<ellipse class="help" cx="{f(ox)}" cy="{f(oy + 25)}" '
             f'rx="{f(R_MITTE)}" ry="{f(RY_RAND * R_MITTE / R_RAND)}"/>')
    # Motive (nur vordere Haelfte)
    for band, liste in (("wiese", WIESE), ("himmel", HIMMEL)):
        b = BAENDER[band]
        sy = b["hz"] / b["s"]
        for e in sorted(liste, key=lambda x: -abs(((x["phi"] + 180) % 360) - 180)):
            phi = ((e["phi"] + 180) % 360) - 180
            if abs(phi) > 61:
                continue
            u = e["u"]
            z = b["z0"] + u * b["hz"] / b["s"]
            x, y = punkt(phi, z)
            sx = math.cos(math.radians(phi))
            o.append(f'<g transform="translate({f(x)},{f(y)}) '
                     f'scale({f(sx)},{f(sy)})">{motiv_svg(e, modus)}</g>')
    # Rand oben (nach den Motiven, damit die Kante sauber bleibt)
    o.append(f'<ellipse class="rand" cx="{f(ox)}" cy="{f(oy)}" '
             f'rx="{f(R_RAND)}" ry="{f(RY_RAND)}"/>')
    o.append(f'<ellipse class="rand2" cx="{f(ox)}" cy="{f(oy + 0.6)}" '
             f'rx="{f(R_RAND - 3.4)}" ry="{f(RY_RAND - 2.6)}"/>')
    o.append(f'<text class="mini2" x="{f(ox)}" y="{f(oy + 82)}" text-anchor="middle">'
             f'Vorderansicht &#8211; rundherum geht das Muster genauso weiter</text>')
    o.append('</svg>')
    return "".join(o)


# --------------------------------------------------------------------------
# 8. SEITE 5: Motivblatt (Schablonen, 1:1)
# --------------------------------------------------------------------------


def uebungsfeld(hoehe=40.0, titel="&#220;bungsfeld"):
    """Ein Streifen in Originalhoehe des Bandes zum Vorueben auf Papier."""
    h = hoehe + 9
    o = [f'<svg width="190mm" height="{f(h)}mm" viewBox="0 0 190 {f(h)}">']
    o.append(f'<text class="mini2" x="0" y="4">{titel}</text>')
    o.append(f'<rect class="help" x="0.3" y="6" width="189.4" height="{f(hoehe)}" rx="1.5"/>')
    o.append(f'<path class="mass" d="M 0.3,{f(6 + hoehe)} L 189.7,{f(6 + hoehe)}"/>')
    o.append('</svg>')
    return "".join(o)


def schritte():
    """Zeichen-Anleitung in je vier Schritten."""
    o = ['<svg width="190mm" height="46mm" viewBox="0 0 190 46">']
    o.append('<path class="help" d="M 95,3 L 95,43"/>')
    o.append('<text class="lab" x="0" y="5">Schmetterling in 4 Schritten</text>')
    for i in range(4):
        x = 12 + i * 24
        o.append(f'<g transform="translate({f(x)},24)">'
                 f'{m_schmetterling(20, "vorlage", False, i + 1)}</g>')
        o.append(f'<text class="mini2" x="{f(x)}" y="43" text-anchor="middle">'
                 f'{i + 1}</text>')
    o.append('<text class="lab" x="103" y="5">Elfe in 4 Schritten</text>')
    for i in range(4):
        x = 115 + i * 24
        o.append(f'<g transform="translate({f(x)},24)">'
                 f'{m_elfe(25, "vorlage", False, False, i + 1)}</g>')
        o.append(f'<text class="mini2" x="{f(x)}" y="43" text-anchor="middle">'
                 f'{i + 1}</text>')
    o.append('</svg>')
    return "".join(o)


def motivblatt():
    zellen = [
        ("elfe", 36, "Elfe gro&#223;", 0),
        ("elfe", 29, "Elfe klein", 0),
        ("schmetterling", 28, "Schmetterling gro&#223;", 0),
        ("schmetterling", 24, "Schmetterling mittel", 0),
        ("schmetterling", 18, "Schmetterling klein", 0),
        ("blume", 22, "Blume gro&#223;", 1),
        ("blume", 17, "Blume klein", 1),
        ("gras", 17, "Grasb&#252;schel", 1),
        ("gras", 12, "Gras klein", 1),
        ("pilz", 16, "Pilz", 1),
        ("schnecke", 15, "Schnecke", 1),
        ("kaefer", 12, "Marienk&#228;fer", 0),
        ("herz", 10, "Herz", 0),
        ("funkeln", 11, "Funkeln", 0),
    ]
    spalten, zellb, zellh = 5, 38.0, 48.0
    reihen = (len(zellen) + spalten - 1) // spalten
    hoehe = reihen * zellh + 8
    o = [f'<svg width="190mm" height="{f(hoehe)}mm" viewBox="0 0 190 {f(hoehe)}">']
    for i, (typ, g, label, fuss) in enumerate(zellen):
        cx = (i % spalten) * zellb + zellb / 2 + 0.5
        cy = (i // spalten) * zellh + 4
        rahmen_y = cy
        o.append(f'<rect class="zelle" x="{f(cx - zellb / 2 + 1.5)}" y="{f(rahmen_y)}" '
                 f'width="{f(zellb - 3)}" height="{f(zellh - 7)}" rx="2"/>')
        my = rahmen_y + (zellh - 14) if fuss else rahmen_y + (zellh - 14) / 2
        e = dict(typ=typ, groesse=g)
        svg = motiv_svg_gross(typ, g)
        o.append(f'<g transform="translate({f(cx)},{f(my)})">{svg}</g>')
        o.append(f'<text class="mini2" x="{f(cx)}" y="{f(rahmen_y + zellh - 9.5)}" '
                 f'text-anchor="middle">{label}</text>')
    o.append('</svg>')
    return "".join(o)


def motiv_svg_gross(typ, g):
    if typ == "elfe":
        return m_elfe(g, "vorlage", True)
    if typ == "schmetterling":
        return m_schmetterling(g, "vorlage", g >= 22)
    if typ == "blume":
        return m_blume(g, "vorlage", nummern=True)
    if typ == "gras":
        return m_gras(g, g * 0.62, "vorlage") + badge(0, -g * 0.45, 2, "vorlage")
    if typ == "kaefer":
        return m_kaefer(g, "vorlage", True)
    if typ == "schnecke":
        return m_schnecke(g, "vorlage", True)
    if typ == "pilz":
        return m_pilz(g, "vorlage", True)
    if typ == "herz":
        return m_herz(g, "vorlage") + badge(0, 0, 2, "vorlage")
    return m_funkeln(g, "vorlage") + badge(0, 0, 1, "vorlage")


def bodenkreis():
    o = ['<svg width="190mm" height="72mm" viewBox="0 0 190 72">']
    cx, cy = 42.0, 36.0
    o.append(f'<circle class="cut" cx="{f(cx)}" cy="{f(cy)}" r="35"/>')
    o.append(f'<g transform="translate({f(cx)},{f(cy - 4)})">'
             f'{m_blume(30, "vorlage", 6)}</g>')
    o.append(f'<text class="mini2" x="{f(cx)}" y="{f(cy + 31)}" text-anchor="middle">'
             f'Bodenkreis &#216; 7,0 cm</text>')
    o.append(f'<text class="lab" x="90" y="20">Extra: Schu&#776;sselboden</text>')
    o.append('<text class="body" x="90" y="29">Der Kreis links ist genau so gro&#223; wie '
             'der Boden der Schu&#776;ssel.</text>')
    o.append('<text class="body" x="90" y="36">Ausschneiden, auf den Boden legen und '
             'au&#223;en herum nachfahren &#8211; oder</text>')
    o.append('<text class="body" x="90" y="43">einfach als Platz f&#252;r Name und Datum '
             'benutzen.</text>')
    o.append('<path class="mass" d="M 90,58 L 133,58"/>')
    o.append('<text class="mini2" x="90" y="63">Name</text>')
    o.append('<path class="mass" d="M 140,58 L 183,58"/>')
    o.append('<text class="mini2" x="140" y="63">Datum</text>')
    o.append('</svg>')
    return "".join(o)


# --------------------------------------------------------------------------
# 9. HTML
# --------------------------------------------------------------------------

CSS = """
*{box-sizing:border-box}
@page{size:A4 portrait;margin:0}
html,body{margin:0;padding:0}
body{font-family:"Segoe UI",Roboto,"DejaVu Sans",Arial,sans-serif;color:#141414;background:#e9e9ea}
.page{width:210mm;height:297mm;padding:10mm;background:#fff;position:relative;overflow:hidden;
      page-break-after:always;break-after:page}
.page:last-child{page-break-after:auto;break-after:auto}
@media screen{.page{margin:8mm auto;box-shadow:0 2mm 7mm rgba(0,0,0,.22)}}
@media print{body{background:#fff}.page{margin:0;box-shadow:none}}

h1{font-size:8.4mm;line-height:1.1;margin:0 0 1.5mm;font-weight:700;letter-spacing:-.02em}
h2{font-size:5mm;margin:4mm 0 2mm;font-weight:700}
.lead{font-size:3.6mm;line-height:1.45;margin:0 0 3mm;color:#3d3d3d}
.hint{font-size:3.1mm;line-height:1.4;margin:0 0 4mm;padding:2.2mm 3mm;background:#f4f4f5;
      border-left:1mm solid #9c9c9c;color:#333}
.kopfline{border-bottom:.5mm solid #191919;margin-bottom:4mm;padding-bottom:2mm}
.mono{font-variant-numeric:tabular-nums}
ol.steps{margin:0 0 4mm;padding-left:5.5mm;font-size:3.3mm;line-height:1.5}
ol.steps li{margin-bottom:1.6mm}
.cols{display:flex;gap:8mm}
.col{flex:1}
table.leg{border-collapse:collapse;width:100%;font-size:3.2mm}
table.leg th{text-align:left;font-weight:700;border-bottom:.4mm solid #191919;padding:1.5mm 1mm}
table.leg td{border-bottom:.25mm solid #cfcfcf;padding:2mm 1mm;vertical-align:middle}
.sw{display:inline-block;width:11mm;height:6mm;border:.3mm solid #191919;vertical-align:middle;border-radius:.8mm}
.sw1{background:#fff}.sw2{background:#ececec}.sw3{background:#cdcdcd}.sw4{background:#9d9d9d}
.feld{display:inline-block;min-width:22mm;border-bottom:.3mm solid #8a8a8a;height:4.5mm}
.foot{position:absolute;bottom:6mm;left:10mm;right:10mm;font-size:2.6mm;color:#8a8a8a;
      border-top:.25mm solid #d5d5d5;padding-top:1.5mm;display:flex;justify-content:space-between}
svg{display:block;overflow:visible}
svg *{vector-effect:non-scaling-stroke}

.ln{fill:none;stroke:#161616;stroke-width:.5;stroke-linecap:round;stroke-linejoin:round}
.lnf{fill:#fff;stroke:#161616;stroke-width:.5;stroke-linecap:round;stroke-linejoin:round}
.thin{fill:none;stroke:#161616;stroke-width:.3;stroke-linecap:round;stroke-linejoin:round}
.tp1{fill:#fff;stroke:#161616;stroke-width:.45;stroke-linejoin:round;stroke-linecap:round}
.tp2{fill:#ececec;stroke:#161616;stroke-width:.45;stroke-linejoin:round;stroke-linecap:round}
.tp3{fill:#cdcdcd;stroke:#161616;stroke-width:.45;stroke-linejoin:round;stroke-linecap:round}
.tp4{fill:#9d9d9d;stroke:#161616;stroke-width:.45;stroke-linejoin:round;stroke-linecap:round}
.cut{fill:none;stroke:#161616;stroke-width:.45}
.help{fill:none;stroke:#b6b6b6;stroke-width:.3;stroke-dasharray:2.2 1.8}
.mass{fill:none;stroke:#5c5c5c;stroke-width:.3}
.skizze{fill:#f7f7f7;stroke:#161616;stroke-width:.6;stroke-linejoin:round}
.schale{fill:#fff;stroke:#161616;stroke-width:.6;stroke-linejoin:round}
.rand{fill:none;stroke:#161616;stroke-width:.6}
.rand2{fill:none;stroke:#bdbdbd;stroke-width:.4}
.zelle{fill:none;stroke:#d2d2d2;stroke-width:.3;stroke-dasharray:1.6 1.4}
.bg circle{fill:#fff;stroke:#161616;stroke-width:.3}
.bg text{font-size:2.5px;font-weight:700;text-anchor:middle;fill:#161616;
         font-family:"Segoe UI",Arial,sans-serif;stroke:none}
text.teil{font-size:3.6px;font-weight:700;fill:#161616;font-family:"Segoe UI",Arial,sans-serif}
text.mini{font-size:2.7px;fill:#6d6d6d;font-family:"Segoe UI",Arial,sans-serif}
text.mini2{font-size:2.9px;fill:#4a4a4a;font-family:"Segoe UI",Arial,sans-serif}
text.masst{font-size:3.2px;fill:#2b2b2b;font-family:"Segoe UI",Arial,sans-serif}
text.lab{font-size:4.4px;font-weight:700;fill:#161616;font-family:"Segoe UI",Arial,sans-serif}
text.body{font-size:3.1px;fill:#3d3d3d;font-family:"Segoe UI",Arial,sans-serif}
"""

FUSS = ('<div class="foot"><span>Elfenwiese &#183; Malvorlage f&#252;r eine Sch&#252;ssel '
        '&#216; 13,1 / 10,0 / 7,0 cm</span><span>Seite {n} von 5 &#183; '
        'in Originalgr&#246;&#223;e drucken (100 %)</span></div>')


def seite1():
    return f"""<section class="page">
<div class="kopfline">
  <h1>Elfenwiese</h1>
  <p class="lead">Malvorlage f&#252;r deine Sch&#252;ssel &#8211; unten eine Wiese,
  dar&#252;ber Schmetterlinge und zwei Elfen. Alles nur Umrisse und vier Graustufen.</p>
</div>
{masskizze()}
<div class="cols">
  <div class="col">
    <h2>So geht&#8217;s</h2>
    <ol class="steps">
      <li><b>Alle 5 Seiten in Originalgr&#246;&#223;e drucken.</b> Im Druckfenster
          &#8222;Gr&#246;&#223;e anpassen / Seitenanpassung&#8220; auf <b>100 %</b> bzw.
          <b>aus</b> stellen. Zur Kontrolle: die 10-cm-Linie auf Seite&nbsp;3 und 4
          muss mit dem Lineal genau 10&nbsp;cm lang sein.</li>
      <li><b>Seite 3 (Himmel)</b> und <b>Seite 4 (Wiese)</b> ausschneiden &#8211;
          je 3 gebogene Teile.</li>
      <li>Die 3 Teile an den <b>geraden Kanten</b> mit Klebeband zu einem <b>Ring</b>
          verbinden (Teil 1&#8211;2&#8211;3&#8211;1).</li>
      <li>Ring um die Sch&#252;ssel legen: Himmelring oben, Wiesenring unten.
          Er passt genau rundherum. So siehst du, wo alles hinkommt.</li>
      <li>Motive von <b>Seite 5</b> einzeln ausschneiden = <b>Schablonen</b>. Auf die
          Sch&#252;ssel legen und mit Bleistift au&#223;en herum nachfahren.</li>
      <li>Erst mit Bleistift vorzeichnen, dann die Umrisse mit dem schwarzen Stift
          nachziehen, zum Schluss die grauen Fl&#228;chen f&#252;llen.</li>
    </ol>
  </div>
  <div class="col">
    <h2>Graustufen 1&#8211;4</h2>
    <table class="leg">
      <tr><th style="width:16mm">Nr.</th><th style="width:20mm">Ton</th>
          <th>bedeutet</th><th style="width:26mm">mein Stift</th></tr>
      <tr><td><b>1</b></td><td><span class="sw sw1"></span></td>
          <td>wei&#223; lassen</td><td><span class="feld"></span></td></tr>
      <tr><td><b>2</b></td><td><span class="sw sw2"></span></td>
          <td>ganz hell &#8211; nur zart dr&#252;ber</td><td><span class="feld"></span></td></tr>
      <tr><td><b>3</b></td><td><span class="sw sw3"></span></td>
          <td>mittelgrau</td><td><span class="feld"></span></td></tr>
      <tr><td><b>4</b></td><td><span class="sw sw4"></span></td>
          <td>dunkel bis schwarz</td><td><span class="feld"></span></td></tr>
    </table>
    <p class="hint" style="margin-top:4mm">Die kleinen Kreise mit Zahlen in der Vorlage
    sagen, welcher Ton in die Fl&#228;che geh&#246;rt. Sp&#228;ter mit Farben: einfach
    oben die Nummer deines Stiftes eintragen &#8211; z.&nbsp;B.
    2&nbsp;=&nbsp;hellblau, 3&nbsp;=&nbsp;rosa, 4&nbsp;=&nbsp;schwarz.</p>
    <h2>Was wo hinkommt</h2>
    <p class="lead" style="font-size:3.2mm">
    <b>Wiese</b> (unten, 2,5&nbsp;cm): Gras, 4 Blumen, Marienk&#228;fer, Schnecke, Pilz.<br>
    <b>Himmel</b> (oben, 4,0&nbsp;cm): 2 Elfen, 10 Schmetterlinge, Funkeln.</p>
  </div>
</div>
{FUSS.format(n=1)}
</section>"""


def seite2():
    return f"""<section class="page">
<div class="kopfline">
  <h1>So sieht sie fertig aus</h1>
  <p class="lead">Die Vorschau in Graustufen &#8211; ungef&#228;hr in Originalgr&#246;&#223;e.
  Zum Vergleichen beim Malen.</p>
</div>
{ansicht("vorschau")}
<div class="cols" style="margin-top:2mm">
  <div class="col">
    <h2>Tipps zum Malen</h2>
    <ol class="steps">
      <li>Sch&#252;ssel vorher mit etwas Sp&#252;li absp&#252;len und gut trocknen,
          damit die Stifte halten.</li>
      <li>Mit der <b>Wiese unten</b> anfangen: erst die langen Grashalme,
          dann die Blumen dazwischen.</li>
      <li>Dann die <b>Schmetterlinge</b>: zuerst der dicke K&#246;rper in der Mitte,
          dann links und rechts je zwei Fl&#252;gel.</li>
      <li>Die <b>Elfen</b> zuletzt &#8211; Kopf, Kleid als Dreieck, dann Fl&#252;gel
          und Zauberstab.</li>
      <li>Alles zuerst hell vorzeichnen. Dunkel kommt immer ganz zum Schluss.</li>
    </ol>
  </div>
  <div class="col">
    <h2>F&#252;r kleine Hände</h2>
    <p class="lead" style="font-size:3.3mm">Jede Form besteht nur aus gro&#223;en, runden
    Bogen &#8211; nichts Kleinteiliges. Wenn ein Motiv zu schwer ist: einfach die
    Schablone von Seite&nbsp;5 ausschneiden, auf die Sch&#252;ssel legen und
    au&#223;en herumfahren. Das kann man auch mit 6&nbsp;Jahren schon gut allein.</p>
    <p class="hint">Reihenfolge auf der Sch&#252;ssel: Wiese &#8594; Schmetterlinge
    &#8594; Elfen &#8594; Funkeln. So verwischt nichts.</p>
  </div>
</div>
<h2>Zeichnen lernen: immer eins nach dem anderen</h2>
{schritte()}
{FUSS.format(n=2)}
</section>"""


def seite5():
    return f"""<section class="page">
<div class="kopfline">
  <h1>Motive einzeln &#8211; Schablonen 1:1</h1>
  <p class="lead">Ausschneiden, auflegen, au&#223;en herumfahren &#8211;
  die Zahlen sind die Graut&#246;ne.</p>
</div>
{motivblatt()}
{bodenkreis()}
{FUSS.format(n=5)}
</section>"""


def baue_html():
    s3 = band_seite(
        "himmel",
        "Wickelvorlage HIMMEL (oberes Band)",
        "Diese 3 Teile ausschneiden und an den geraden Kanten zu einem Ring "
        "zusammenkleben. Der Ring passt genau um den oberen Teil der Sch&#252;ssel "
        "(&#216; 13,1 cm oben, &#216; 10,0 cm unten).",
        "Die gebogene Form ist Absicht: eine Sch&#252;ssel ist ein Kegel &#8211; "
        "flach ausgebreitet ergibt das einen Kreisbogen. Motive, die an einer Kante "
        "abgeschnitten sind, werden beim Zusammenkleben wieder vollst&#228;ndig.")
    s3 = s3.replace("</section>", FUSS.format(n=3) + "</section>")
    s4 = band_seite(
        "wiese",
        "Wickelvorlage WIESE (unteres Band)",
        "Ebenfalls 3 Teile, genauso zu einem Ring zusammenkleben. Er passt um den "
        "unteren Teil der Sch&#252;ssel (&#216; 10,0 cm oben, &#216; 7,0 cm unten).",
        "Das Gras w&#228;chst zur <b>Innenkante</b> hin &#8211; die zeigt beim "
        "Aufsetzen nach unten zum Boden der Sch&#252;ssel.")
    s4 = s4.replace(
        "</section>",
        '<p class="lead" style="font-size:3.3mm;margin:4mm 0 1mm">'
        '<b>Erst auf Papier &#252;ben:</b> das Feld unten ist genau so hoch wie das '
        'Wiesenband (2,5&nbsp;cm).</p>'
        + uebungsfeld(25.0, "Die Linie unten ist der Boden &#8211; von dort w&#228;chst das Gras nach oben.")
        + FUSS.format(n=4) + "</section>")

    return ("<!doctype html>\n<html lang=\"de\"><head><meta charset=\"utf-8\">"
            "<title>Elfenwiese &#8211; Malvorlage Sch&#252;ssel</title>"
            f"<style>{CSS}</style></head><body>"
            + seite1() + seite2() + s3 + s4 + seite5()
            + "</body></html>\n")


if __name__ == "__main__":
    hier = os.path.dirname(os.path.abspath(__file__))
    ziel = os.path.join(hier, "elfenwiese-schuessel.html")
    with open(ziel, "w", encoding="utf-8") as fh:
        fh.write(baue_html())
    print(f"geschrieben: {ziel}")
    print(f"Himmelband: Abwicklung {W_HIMMEL:.2f} Grad, "
          f"Radien {LI_HIMMEL:.2f}-{LO_HIMMEL:.2f} mm, Mantellinie {S_HIMMEL:.2f} mm")
    print(f"Wiesenband: Abwicklung {W_WIESE:.2f} Grad, "
          f"Radien {LI_WIESE:.2f}-{LO_WIESE:.2f} mm, Mantellinie {S_WIESE:.2f} mm")
    for b in ("himmel", "wiese"):
        bw, bh = stueck_box(b)
        print(f"  Teilstueck {b}: {bw:.1f} x {bh:.1f} mm")
