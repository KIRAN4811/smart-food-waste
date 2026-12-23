-- Idempotent Supabase SQL sync for trained SmartFood AI demand models & conformal buffer metadata
-- Run inside Supabase SQL Editor (project: oekpbkvgvnzjyddukcqa)

WITH cleanup_metrics AS (
  DELETE FROM public.forecast_metrics
  WHERE business_id IS NULL AND business_type IN ('canteen', 'restaurant', 'hostel', 'retailer')
),
cleanup_models AS (
  DELETE FROM public.ml_models
  WHERE business_id IS NULL AND model_name IN (
    'canteen_demand_rf', 'restaurant_demand_rf', 'hostel_demand_rf', 'retailer_demand_rf',
    'canteen_demand_ml', 'restaurant_demand_ml', 'hostel_demand_ml', 'retailer_demand_ml'
  )
),
inserted AS (
  INSERT INTO public.ml_models (
    business_id, business_type, model_name, model_version, algorithm,
    training_records, evaluation_metrics, model_file_path, model_status, is_active, trained_at
  )
  VALUES
    (
      NULL, 'canteen', 'canteen_demand_ml', '1.1.0', 'RandomForestRegressor',
      70306,
      '{"baseline_mae":45.706,"baseline_rmse":67.238,"mae":24.169,"rmse":35.345,"mape":16.86,"test_records":23902,"mape_excluded_zeros":4,"split_date":"2026-07-01","items_count":15,"buffer_method":"Split-Conformal Residual Quantile (p80)","buffer_min_pct":8.67,"buffer_median_pct":15.51,"buffer_max_pct":20.03}'::jsonb,
      'app/ml/artifacts/canteen_model.joblib', 'trained', true, '2026-12-23T00:51:58.122282+00:00'
    ),
    (
      NULL, 'restaurant', 'restaurant_demand_ml', '1.1.0', 'RandomForestRegressor',
      137724,
      '{"baseline_mae":19.572,"baseline_rmse":27.36,"mae":14.431,"rmse":19.638,"mape":23.27,"test_records":46228,"mape_excluded_zeros":1,"split_date":"2026-07-01","items_count":24,"buffer_method":"Split-Conformal Residual Quantile (p80)","buffer_min_pct":6.96,"buffer_median_pct":18.41,"buffer_max_pct":28.6}'::jsonb,
      'app/ml/artifacts/restaurant_model.joblib', 'trained', true, '2026-12-23T00:52:05.311162+00:00'
    ),
    (
      NULL, 'hostel', 'hostel_demand_ml', '1.1.0', 'RandomForestRegressor',
      150150,
      '{"baseline_mae":13.166,"baseline_rmse":20.948,"mae":11.211,"rmse":17.074,"mape":33.55,"test_records":50600,"mape_excluded_zeros":122,"split_date":"2026-07-01","items_count":25,"buffer_method":"Split-Conformal Residual Quantile (p80)","buffer_min_pct":13.47,"buffer_median_pct":24.94,"buffer_max_pct":29.83}'::jsonb,
      'app/ml/artifacts/hotel_model.joblib', 'trained', true, '2026-12-23T00:52:12.728423+00:00'
    ),
    (
      NULL, 'retailer', 'retailer_demand_ml', '2.0.0', 'HistGradientBoostingRegressor (log1p)',
      244062,
      '{"baseline_mae":26.429,"baseline_rmse":57.947,"mae":12.261,"rmse":27.446,"mape":10.29,"test_records":82248,"mape_excluded_zeros":0,"split_date":"2026-07-01","items_count":48,"buffer_method":"Split-Conformal Residual Quantile (p80)","buffer_min_pct":7.32,"buffer_median_pct":10.86,"buffer_max_pct":15.06}'::jsonb,
      'app/ml/artifacts/retailer_model.joblib', 'trained', true, '2026-12-23T00:52:14.587036+00:00'
    )
  RETURNING id, business_type, model_name, evaluation_metrics, trained_at
)
INSERT INTO public.forecast_metrics (
  business_id, business_type, model_id, mae, rmse, mape, sample_count, evaluated_at
)
SELECT
  NULL,
  i.business_type,
  i.id,
  (i.evaluation_metrics->>'mae')::numeric,
  (i.evaluation_metrics->>'rmse')::numeric,
  (i.evaluation_metrics->>'mape')::numeric,
  (i.evaluation_metrics->>'test_records')::integer,
  i.trained_at
FROM inserted i
RETURNING id, business_type, model_id, mae, rmse, mape, sample_count;
