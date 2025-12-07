import React, { useMemo, useState } from "react";
import shelvesData from "../data/pharmacy_shelves_2019_2023.json";

type Tier = "generic" | "specialty" | "hero_specialty" | "extreme_specialty";

type Drug = {
  id: string;
  brand_name: string;
  generic_name: string;
  year: number;
  tier: Tier;
  total_spend: number;
  total_claims: number;
  avg_spend_per_claim: number;
  story_blurb?: string;
};

type ShelvesFile = {
  years: number[];
  shelves: { [year: string]: Drug[] };
};

const SHELF_HEIGHT = 80;

const PharmacyShelf: React.FC = () => {
  const data = shelvesData as ShelvesFile;

  const [year, setYear] = useState<number>(2019);
  const [stage, setStage] = useState<0 | 1 | 2 | 3>(0);

  const allDrugsForYear: Drug[] = data.shelves[String(year)] || [];

  const activeDrugs = useMemo(() => {
    return allDrugsForYear.filter((d) => {
      if (stage === 0) {
        return d.tier === "generic";
      }
      if (stage === 1) {
        return d.tier === "generic" || d.tier === "hero_specialty";
      }
      if (stage === 2) {
        return (
          d.tier === "generic" ||
          d.tier === "hero_specialty" ||
          d.tier === "specialty"
        );
      }
      if (stage === 3) {
        return true; // all tiers
      }
      return true;
    });
  }, [allDrugsForYear, stage]);

  const layout = useMemo(() => {
    const totalSpend = activeDrugs.reduce(
      (sum, d) => sum + d.total_spend,
      0
    );
    let x = 0;
    return activeDrugs.map((d) => {
      const frac = totalSpend > 0 ? d.total_spend / totalSpend : 0;
      const width = frac * 100;
      const pos = { drug: d, x, width };
      x += width;
      return pos;
    });
  }, [activeDrugs]);

  return (
    <div>
      <div style={{ marginBottom: "0.75rem", display: "flex", gap: "0.5rem" }}>
        <label>
          Year{" "}
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {data.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => setStage(0)}>Stage 0</button>
        <button onClick={() => setStage(1)}>Stage 1</button>
        <button onClick={() => setStage(2)}>Stage 2</button>
        <button onClick={() => setStage(3)}>Stage 3</button>
      </div>

      <div
        style={{
          position: "relative",
          width: "100%",
          height: SHELF_HEIGHT,
          borderBottom: "4px solid #bbb",
          overflow: "hidden",
        }}
      >
        {layout.map(({ drug, x, width }) => {
          const isGeneric = drug.tier === "generic";
          const isHero = drug.tier === "hero_specialty";
          const isMeteor = drug.tier === "extreme_specialty";

          return (
            <div
              key={drug.id}
              style={{
                position: "absolute",
                left: `${x}%`,
                width: `${width}%`,
                height: "100%",
                transition: "all 600ms cubic-bezier(0.16, 1, 0.3, 1)",
                backgroundColor: isGeneric
                  ? "#dfe8f0"
                  : isMeteor
                  ? "#ff4fa8"
                  : "#ff7a4f",
                border: isHero || isMeteor ? "2px solid #333" : "1px solid #ccc",
                boxShadow:
                  isHero || isMeteor ? "0 4px 8px rgba(0,0,0,0.25)" : "",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: width > 5 ? "0.6rem" : "0.5rem",
                color: "#222",
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
              title={`${drug.brand_name}
$${drug.avg_spend_per_claim.toFixed(0)} per claim
Total spend: $${drug.total_spend.toLocaleString()}`}
            >
              {width > 4 ? drug.brand_name : ""}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PharmacyShelf;

