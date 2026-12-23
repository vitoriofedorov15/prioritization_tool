"""Public names used by FastAPI for the original ranking methods."""

from prioritization_tool.logic.MoSCoW.moscow import calculate as moscow_calculate
from prioritization_tool.logic.MoSCoW.parser import load_requirements, load_weights
from prioritization_tool.logic.Kano.kano import process_kano_csv
from prioritization_tool.logic.TOPSIS.topsis import process_topsis
from prioritization_tool.logic.fuzzy_ahp import process_fuzzy_ahp_type1, process_fuzzy_ahp_type2
from prioritization_tool.logic.fuzzy_topsis import calculate_fuzzy_topsis
from prioritization_tool.logic.fuzzy_delphi import process_fuzzy_delphi, process_delphi_ifs
from prioritization_tool.logic.intuitionistic_topsis import calculate_ifs_topsis
