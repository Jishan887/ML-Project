import os
from flask import Flask, jsonify, request, render_template
import numpy as np
import pandas as pd

from sources.pipeline.predict_pipeline import CustomData, PredictPipeline

application = Flask(__name__)
app = application


def get_dashboard_stats():
    """Load summary metrics from artifacts/data.csv for dashboard visualizations."""
    data_path = os.path.join("artifacts", "data.csv")
    if not os.path.exists(data_path):
        return {
            "total_students": 1000,
            "avg_math": 66.1,
            "avg_reading": 69.2,
            "avg_writing": 68.1,
            "best_score": 95.4,
            "pass_math": 68,
            "pass_reading": 75,
            "pass_writing": 72,
            "prep_completed_pct": 36,
            "standard_lunch_pct": 64,
            "high_achievers_pct": 20,
            "by_parent_edu": [],
            "by_ethnicity": [],
        }

    df = pd.read_csv(data_path)
    parent_order = [
        ("master's degree", "Master's Degree"),
        ("bachelor's degree", "Bachelor's Degree"),
        ("associate's degree", "Associate's Degree"),
        ("some college", "Some College"),
        ("some high school", "Some High School"),
        ("high school", "High School"),
    ]
    parent_grouped = (
        df.groupby("parental_level_of_education")[
            ["math_score", "reading_score", "writing_score"]
        ]
        .mean()
        .round(1)
        .to_dict(orient="index")
    )
    by_parent_edu = [
        {
            "key": key,
            "label": label,
            "math": parent_grouped.get(key, {}).get("math_score", 0),
            "reading": parent_grouped.get(key, {}).get("reading_score", 0),
            "writing": parent_grouped.get(key, {}).get("writing_score", 0),
        }
        for key, label in parent_order
    ]

    eth_grouped = (
        df.groupby("race_ethnicity")[["math_score", "reading_score", "writing_score"]]
        .mean()
        .round(1)
        .to_dict(orient="index")
    )
    by_ethnicity = [
        {
            "key": grp,
            "label": grp.title(),
            "math": eth_grouped.get(grp, {}).get("math_score", 0),
            "reading": eth_grouped.get(grp, {}).get("reading_score", 0),
            "writing": eth_grouped.get(grp, {}).get("writing_score", 0),
        }
        for grp in sorted(eth_grouped.keys())
    ]

    avg_series = df[["math_score", "reading_score", "writing_score"]].mean(axis=1)
    return {
        "total_students": int(len(df)),
        "avg_math": round(float(df["math_score"].mean()), 1),
        "avg_reading": round(float(df["reading_score"].mean()), 1),
        "avg_writing": round(float(df["writing_score"].mean()), 1),
        "best_score": round(float(avg_series.quantile(0.99)), 1),
        "pass_math": round(float((df["math_score"] >= 60).mean() * 100)),
        "pass_reading": round(float((df["reading_score"] >= 60).mean() * 100)),
        "pass_writing": round(float((df["writing_score"] >= 60).mean() * 100)),
        "prep_completed_pct": round(
            float((df["test_preparation_course"] == "completed").mean() * 100)
        ),
        "standard_lunch_pct": round(float((df["lunch"] == "standard").mean() * 100)),
        "high_achievers_pct": round(float((avg_series >= 80).mean() * 100)),
        "by_parent_edu": by_parent_edu,
        "by_ethnicity": by_ethnicity,
    }


def _extract_payload(source):
    return {
        "gender": source.get("gender"),
        "race_ethnicity": source.get("ethnicity") or source.get("race_ethnicity"),
        "parental_level_of_education": source.get("parental_level_of_education"),
        "lunch": source.get("lunch"),
        "test_preparation_course": source.get("test_preparation_course"),
        "reading_score": float(source.get("reading_score")),
        "writing_score": float(source.get("writing_score")),
    }


def _run_prediction(payload):
    data = CustomData(
        gender=payload["gender"],
        race_ethnicity=payload["race_ethnicity"],
        parental_level_of_education=payload["parental_level_of_education"],
        lunch=payload["lunch"],
        test_preparation_course=payload["test_preparation_course"],
        reading_score=payload["reading_score"],
        writing_score=payload["writing_score"],
    )
    pred_df = data.get_data_as_data_frame()
    predict_pipeline = PredictPipeline()
    results = predict_pipeline.predict(pred_df)
    raw_score = float(results[0])
    clamped_score = round(max(0.0, min(100.0, raw_score)), 2)
    return round(raw_score, 2), clamped_score


@app.route("/")
def index():
    return render_template(
        "index.html",
        stats=get_dashboard_stats(),
        active_page="dashboard",
        results=None,
        form_data={},
    )


@app.route("/predictdata", methods=["GET", "POST"])
def predict_datapoint():
    stats = get_dashboard_stats()
    if request.method == "GET":
        return render_template(
            "home.html",
            stats=stats,
            active_page="predictor",
            results=None,
            form_data={},
        )

    try:
        payload = _extract_payload(request.form)
        raw_score, clamped_score = _run_prediction(payload)
        return render_template(
            "home.html",
            stats=stats,
            active_page="predictor",
            results=clamped_score,
            raw_results=raw_score,
            form_data=payload,
        )
    except Exception as e:
        return (
            render_template(
                "home.html",
                stats=stats,
                active_page="predictor",
                results=None,
                error=str(e),
                form_data=request.form.to_dict(),
            ),
            400,
        )


@app.route("/api/predict", methods=["POST"])
def api_predict():
    try:
        source = request.get_json(silent=True) or request.form
        payload = _extract_payload(source)
        raw_score, clamped_score = _run_prediction(payload)
        return jsonify(
            {
                "status": "ok",
                "predicted_math_score": clamped_score,
                "raw_score": raw_score,
                "input": payload,
            }
        )
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400


if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True)