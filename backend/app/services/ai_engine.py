from dataclasses import dataclass
from typing import Any, Dict, List
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

FEATURE_COLUMNS = [
    "temp_ratio",
    "pressure_ratio",
    "vibration_ratio",
    "runtime_hours",
    "downtime_ratio",
]


@dataclass
class PredictionResult:
    failure_probability: float
    risk_level: str
    predicted_health_score: float
    estimated_rul_hours: float
    root_cause: str
    contributing_factors: List[Dict[str, Any]]
    recommendation: str
    model_version: str
    confidence_score: float


class DisruptionAIEngine:
    """Scikit-Learn RandomForest predictive maintenance & disruption engine."""

    MODEL_VERSION = "rf-ews-v1.0"

    def __init__(self) -> None:
        self.pipeline: Pipeline
        self.metrics: Dict[str, Any] = {}
        self._train_model()

    def _generate_training_data(self, n_samples: int = 1600) -> pd.DataFrame:
        rng = np.random.default_rng(42)
        temp_ratio = rng.uniform(0.55, 1.20, n_samples)
        pressure_ratio = rng.uniform(0.60, 1.20, n_samples)
        vibration_ratio = rng.uniform(0.20, 1.30, n_samples)
        runtime_hours = rng.uniform(100.0, 3200.0, n_samples)
        downtime_ratio = rng.uniform(0.0, 0.12, n_samples)

        stress_score = (
            np.maximum(0.0, temp_ratio - 0.80) * 2.3
            + np.maximum(0.0, pressure_ratio - 0.82) * 2.0
            + np.maximum(0.0, vibration_ratio - 0.65) * 2.7
            + (runtime_hours / 3200.0) * 0.45
            + downtime_ratio * 2.8
            + rng.normal(0.0, 0.08, n_samples)
        )
        failure = (stress_score > 0.92).astype(int)

        return pd.DataFrame(
            {
                "temp_ratio": temp_ratio,
                "pressure_ratio": pressure_ratio,
                "vibration_ratio": vibration_ratio,
                "runtime_hours": runtime_hours,
                "downtime_ratio": downtime_ratio,
                "failure": failure,
            }
        )

    def _train_model(self) -> None:
        df = self._generate_training_data()
        X = df[FEATURE_COLUMNS]
        y = df["failure"]

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.25, random_state=42, stratify=y
        )

        self.pipeline = Pipeline(
            steps=[
                ("scaler", StandardScaler()),
                (
                    "clf",
                    RandomForestClassifier(
                        n_estimators=120,
                        max_depth=8,
                        min_samples_split=4,
                        random_state=42,
                    ),
                ),
            ]
        )
        self.pipeline.fit(X_train, y_train)
        preds = self.pipeline.predict(X_test)

        clf: RandomForestClassifier = self.pipeline.named_steps["clf"]
        importances = {
            col: round(float(imp), 4)
            for col, imp in zip(FEATURE_COLUMNS, clf.feature_importances_)
        }

        self.metrics = {
            "model_version": self.MODEL_VERSION,
            "algorithm": "RandomForestClassifier (120 trees)",
            "training_samples": len(X_train),
            "validation_samples": len(X_test),
            "accuracy": round(float(accuracy_score(y_test, preds)), 4),
            "precision": round(float(precision_score(y_test, preds, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, preds, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, preds, zero_division=0)), 4),
            "feature_importances": importances,
        }

    def predict(
        self,
        *,
        machine_code: str,
        temperature: float,
        pressure: float,
        vibration: float,
        runtime_hours: float,
        downtime_hours: float,
        rated_temp_max: float = 85.0,
        rated_pressure_max: float = 145.0,
        rated_vibration_max: float = 4.5,
        high_threshold: float = 0.55,
        critical_threshold: float = 0.78,
    ) -> PredictionResult:
        temp_ratio = temperature / max(rated_temp_max, 1.0)
        pressure_ratio = pressure / max(rated_pressure_max, 1.0)
        vibration_ratio = vibration / max(rated_vibration_max, 0.1)
        downtime_ratio = downtime_hours / max(runtime_hours + downtime_hours, 1.0)

        sample = pd.DataFrame(
            [
                {
                    "temp_ratio": temp_ratio,
                    "pressure_ratio": pressure_ratio,
                    "vibration_ratio": vibration_ratio,
                    "runtime_hours": runtime_hours,
                    "downtime_ratio": downtime_ratio,
                }
            ]
        )
        prob = float(self.pipeline.predict_proba(sample)[0][1])
        prob = round(min(0.99, max(0.02, prob)), 3)

        if prob >= critical_threshold:
            risk_level = "Critical"
        elif prob >= high_threshold:
            risk_level = "High"
        elif prob >= 0.30:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        predicted_health = round(max(5.0, min(99.0, (1.0 - prob * 0.78) * 100.0)), 1)
        rul_hours = round(max(4.0, (1.0 - prob) * 720.0), 1)

        # Contributing factor breakdown
        raw_impacts = {
            "Temperature": max(0.05, temp_ratio - 0.55),
            "Pressure": max(0.05, pressure_ratio - 0.55),
            "Vibration": max(0.05, vibration_ratio - 0.35),
            "Runtime Wear": max(0.04, runtime_hours / 3000.0),
        }
        total_imp = sum(raw_impacts.values()) or 1.0
        values_display = {
            "Temperature": f"{temperature:.1f} °C",
            "Pressure": f"{pressure:.1f} bar",
            "Vibration": f"{vibration:.2f} mm/s",
            "Runtime Wear": f"{runtime_hours:.0f} hrs",
        }
        contributing = sorted(
            [
                {
                    "factor": k,
                    "impact": round(v / total_imp, 2),
                    "value": values_display[k],
                }
                for k, v in raw_impacts.items()
            ],
            key=lambda x: x["impact"],
            reverse=True,
        )

        primary = contributing[0]["factor"]
        if risk_level == "Low":
            root_cause = "All sensor telemetry parameters operating within nominal thresholds"
            recommendation = f"Continue standard monitoring cadence for {machine_code}; schedule routine preventive inspection at next 500-hour milestone."
        elif primary == "Vibration":
            root_cause = f"Elevated radial/harmonic vibration ({vibration:.2f} mm/s) indicating bearing or shaft misalignment"
            recommendation = f"Inspect spindle/actuator bearings on {machine_code}, check mounting torque, and schedule predictive alignment before {rul_hours:.0f}h RUL."
        elif primary == "Temperature":
            root_cause = f"Thermal load drift ({temperature:.1f}°C vs {rated_temp_max:.1f}°C limit) risking component fatigue"
            recommendation = f"Flush coolant circuit, verify thermal blower airflow, and derate {machine_code} peak duty cycle by 15-20%."
        elif primary == "Pressure":
            root_cause = f"Hydraulic/pneumatic over-pressurization ({pressure:.1f} bar) straining seals and valves"
            recommendation = f"Calibrate pressure relief valves on {machine_code} and stage Viton seal replacement kit (PRT-HYD-09)."
        else:
            root_cause = f"Cumulative mechanical runtime wear ({runtime_hours:.0f} hrs) degrading asset reliability"
            recommendation = f"Execute comprehensive preventive overhaul on {machine_code} and replace high-wear consumables."

        confidence = round(0.86 + abs(prob - 0.5) * 0.22, 3)

        return PredictionResult(
            failure_probability=prob,
            risk_level=risk_level,
            predicted_health_score=predicted_health,
            estimated_rul_hours=rul_hours,
            root_cause=root_cause,
            contributing_factors=contributing,
            recommendation=recommendation,
            model_version=self.MODEL_VERSION,
            confidence_score=min(0.98, confidence),
        )


ai_engine = DisruptionAIEngine()

