#!/usr/bin/env python3
"""Vérifie la cohérence des transcriptions de reçus (recus/transcriptions/*.json).

C'est le même contrôle que l'app fera après chaque lecture de reçu par l'IA :
  1. quantité × prix unitaire = total de chaque ligne (à 1 cent près) ;
  2. somme des lignes (articles, rabais, consignes) = sous-total ;
  3. sous-total + taxes = total ;
  4. nombre d'articles = somme des quantités (un article au poids compte pour 1) ;
  5. rabais imprimés = économies annoncées par le reçu ;
  6. chaque rabais ou consigne pointe vers un article.

Usage : python3 scripts/verifier_recus.py [fichier.json ...]
Sans argument, vérifie tous les fichiers du dossier recus/transcriptions/.
"""

import json
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

CENT = Decimal("0.01")
ROOT = Path(__file__).resolve().parent.parent


def d(value) -> Decimal:
    return Decimal(str(value))


def round_cent(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def check(path: Path) -> list[str]:
    data = json.loads(path.read_text(encoding="utf-8"))
    errors: list[str] = []
    lines = data["lines"]

    for i, line in enumerate(lines):
        if line["type"] == "item":
            expected = round_cent(d(line["quantity"]) * d(line["unit_price"]))
            if abs(expected - d(line["line_total"])) > CENT:
                errors.append(
                    f"ligne {i} ({line['raw_text']}) : {line['quantity']} × "
                    f"{line['unit_price']} = {expected}, reçu indique {line['line_total']}"
                )
            if "gross_weight" in line:
                net = d(line["gross_weight"]) - d(line["tare"])
                if net != d(line["quantity"]):
                    errors.append(f"ligne {i} ({line['raw_text']}) : brut − tare ≠ net")
        elif line["type"] in ("discount", "deposit"):
            target = line.get("applies_to_line")
            if target is None or not (0 <= target < len(lines)) or lines[target]["type"] != "item":
                errors.append(f"ligne {i} ({line['raw_text']}) : applies_to_line invalide")
        else:
            errors.append(f"ligne {i} : type inconnu « {line['type']} »")

    lines_sum = sum((d(l["line_total"]) for l in lines), Decimal("0"))
    if lines_sum != d(data["subtotal"]):
        errors.append(f"somme des lignes {lines_sum} ≠ sous-total {data['subtotal']}")

    taxes_sum = sum((d(t["amount"]) for t in data["taxes"]), Decimal("0"))
    if d(data["subtotal"]) + taxes_sum != d(data["total"]):
        errors.append(f"sous-total + taxes = {d(data['subtotal']) + taxes_sum} ≠ total {data['total']}")

    for t in data["taxes"]:
        expected = round_cent(d(t["base"]) * d(t["rate"]))
        if abs(expected - d(t["amount"])) > CENT:
            errors.append(f"taxe {t['type']} : {t['base']} × {t['rate']} = {expected} ≠ {t['amount']}")

    count = 0
    for l in lines:
        if l["type"] == "item":
            count += 1 if l["unit"] == "kg" else int(l["quantity"])
    if "item_count" in data and count != data["item_count"]:
        errors.append(f"nombre d'articles calculé {count} ≠ reçu {data['item_count']}")

    if "savings" in data:
        printed = sum((d(l["discount"]) for l in lines if "discount" in l), Decimal("0"))
        printed += sum((-d(l["line_total"]) for l in lines if l["type"] == "discount"), Decimal("0"))
        if printed != d(data["savings"]):
            errors.append(f"rabais imprimés {printed} ≠ économies annoncées {data['savings']}")

    return errors


def main() -> int:
    paths = [Path(p) for p in sys.argv[1:]] or sorted((ROOT / "recus" / "transcriptions").glob("*.json"))
    failures = 0
    for path in paths:
        errors = check(path)
        name = path.name
        if errors:
            failures += 1
            print(f"✗ {name}")
            for e in errors:
                print(f"    {e}")
        else:
            print(f"✓ {name}")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
