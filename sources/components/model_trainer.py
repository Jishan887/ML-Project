import os
import sys
from dataclasses import dataclass

from catboost import CatBoostRegressor

from sklearn.ensemble import(
    AdaBoostRegressor,
    GradientBoostingRegressor,
    RandomForestRegressor
)

from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score
from sklearn.neighbors import KNeighborsRegressor
from sklearn.tree import DecisionTreeRegressor
from xgboost import XGBRFRegressor

from sources.exception import CustomException
from sources.logger import logging

from sources.utils import save_object, evaluate_models

@dataclass
class ModelTrainerConfig:
    trained_model_file_path = os.path.join("artifacts" , "model.pkl")

class ModelTrainer:
    def __init__(self):
        self.model_trainer_config= ModelTrainerConfig()

    def initiate_model_trainer(self,train_array,test_array):
        try:
            logging.info("split training and test input data")

            x_train, y_train, x_test, y_test = (

                train_array[:, :-1],
                train_array[:, -1],
                test_array[:, :-1],
                test_array[:, -1]
            )

            models = {
                "Random Forest":RandomForestRegressor(),
                "Decision tree" : DecisionTreeRegressor(),
                "Gradient Boosting" : GradientBoostingRegressor(),
                "Linear Regression" : LinearRegression(),
                "XGB regressor": XGBRFRegressor(
                    tree_method="hist",
                    device="cuda"
                ),
                "CatboostRegressor": CatBoostRegressor(       
                                task_type="GPU",
                                devices="0",
                                verbose=False
                ),
                "ADA boost Regr"
                "essor": AdaBoostRegressor(),
                "K-Neighbour Regressor": KNeighborsRegressor(),


            }

            
            params = {
                "Decision tree": {
                    'splitter': ['best', 'random'],
                    'max_features': ['sqrt', 'log2'],
                },

                "Random Forest": {
                    'max_features': ['sqrt', None],
                    'n_estimators': [32, 64, 128],
                },

                "Gradient Boosting": {
                    'loss': ['squared_error', 'absolute_error'],
                    'learning_rate': [0.1, 0.05],
                    'subsample': [0.8, 0.9],
                    'max_features': ['sqrt', None],
                    'n_estimators': [32, 64],
                },

                "Linear Regression": {},

                "K-Neighbour Regressor": {
                    'n_neighbors': [5, 7, 9],
                },

                "XGB regressor": {
                    'learning_rate': [0.1, 0.05],
                    'n_estimators': [32, 64],
                },

                "CatboostRegressor": {
                    'depth': [6, 8],
                    'learning_rate': [0.05, 0.1],
                    'iterations': [50, 100],
                },

                "ADA boost Regressor": {
                    'learning_rate': [0.1, 0.5],
                    'loss': ['linear', 'square'],
                    'n_estimators': [32, 64],
                },
            }







            

            model_report = evaluate_models(
                x_train=x_train,
                y_train=y_train,
                x_test=x_test,
                y_test=y_test,
                models=models,
                param = params,
            )

            # to get best model score from dict
            best_model_score = max(sorted(model_report.values()))

            ## to get best model name from dict

            best_model_name = list(model_report.keys())[
                list(model_report.values()).index(best_model_score)
            ]

            best_model = models[best_model_name]

            if best_model_score <0.6:
                raise CustomException("No best Model found ")

            logging.info(f"Best Found Model on both trining And Testing Datasets")

            save_object(
                file_path=self.model_trainer_config.trained_model_file_path,
                obj= best_model
            )
            best_model_score = max(sorted(model_report.values()))

            best_model_name = list(model_report.keys())[
                list(model_report.values()).index(best_model_score)
            ]

            print("Best Model:", best_model_name)

            best_model = models[best_model_name]

            predicted = best_model.predict(x_test)
            r2 = r2_score(y_test, predicted)
            return r2

        except Exception as e:
            raise CustomException(e , sys)
