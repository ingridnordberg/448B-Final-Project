# data/build_pharmacy_shelves_2019_2023.py
import pandas as pd
import json
from pathlib import Path

CSV_PATH = Path("/Users/julialuyten/Downloads/Medicaid Spending by Drug/2023/DSD_MCD_RY25_P06_V20_D23_BGM.csv")
OUTPUT_JSON_PATH = Path("data/pharmacy_shelves_2019_2023.json")

YEARS = [2019, 2020, 2021, 2022, 2023]

# Story "characters"
HERO_DRUGS = {
    "HUMIRA": "Autoimmune biologic that kept getting more expensive.",
    "TRULICITY": "GLP-1 drug that reshaped diabetes care.",
    # add more hero drugs if you want them highlighted
}

METEOR_DRUG = "ZOLGENSMA"  # change to whatever your ultra-expensive drug is


def classify_tier(brand_upper: str, avg_per_claim: float) -> str:
    """Classify a drug into generic / specialty / hero_specialty / extreme_specialty."""
    # Manual overrides first
    if brand_upper == METEOR_DRUG:
        return "extreme_specialty"
    if brand_upper in HERO_DRUGS:
        return "hero_specialty"

    # Thresholds – tweak after you inspect the data once
    if avg_per_claim < 100:
        return "generic"
    elif avg_per_claim < 10000:
        return "specialty"
    else:
        return "extreme_specialty"


def main():
    df = pd.read_csv(CSV_PATH)

    # Clean names
    df["Brnd_Name"] = df["Brnd_Name"].astype(str).str.strip()
    df["Gnrc_Name"] = df["Gnrc_Name"].astype(str).str.strip()

    shelves = {}

    for year in YEARS:
        spend_col = f"Tot_Spndng_{year}"
        clms_col = f"Tot_Clms_{year}"
        avg_col = f"Avg_Spnd_Per_Clm_{year}"

        sub = df[["Brnd_Name", "Gnrc_Name", spend_col, clms_col, avg_col]].copy()
        sub = sub[(sub[spend_col] > 0) & (sub[clms_col] > 0)]

        # Mix top by spending (expensive drugs) and some top by volume (to include generics)
        # But limit volume-based to avoid too many generics overwhelming the story
        TOP_BY_SPEND = 190  # Top expensive drugs (most of the shelf)
        TOP_BY_VOLUME = 15  # Just a few generics to show they exist but are tiny
        
        top_by_spend = sub.sort_values(spend_col, ascending=False).head(TOP_BY_SPEND)
        top_by_volume = sub.sort_values(clms_col, ascending=False).head(TOP_BY_VOLUME)
        
        # Combine and deduplicate (spending takes priority)
        combined = pd.concat([top_by_spend, top_by_volume]).drop_duplicates(subset=["Brnd_Name", "Gnrc_Name"], keep='first')
        sub = combined

        drugs_this_year = []
        for _, row in sub.iterrows():
            brand = row["Brnd_Name"]
            brand_upper = brand.upper()

            total_spend = float(row[spend_col])
            total_clms = int(row[clms_col])
            avg_per_claim = float(row[avg_col])

            tier = classify_tier(brand_upper, avg_per_claim)

            rec = {
                "id": brand_upper,  # stable key
                "brand_name": brand,
                "generic_name": row["Gnrc_Name"],
                "year": year,
                "tier": tier,
                "total_spend": total_spend,
                "total_claims": total_clms,
                "avg_spend_per_claim": avg_per_claim,
            }

            if brand_upper in HERO_DRUGS:
                rec["story_blurb"] = HERO_DRUGS[brand_upper]
            if brand_upper == METEOR_DRUG:
                rec["story_blurb"] = "An ultra-expensive therapy with very few patients."

            drugs_this_year.append(rec)

        drugs_this_year = sorted(
            drugs_this_year,
            key=lambda r: r["total_spend"],
            reverse=True,
        )

        shelves[str(year)] = drugs_this_year

    out = {"years": YEARS, "shelves": shelves}

    OUTPUT_JSON_PATH.write_text(json.dumps(out, indent=2))
    print(f"Saved {OUTPUT_JSON_PATH} with years {YEARS}")


if __name__ == "__main__":
    main()

