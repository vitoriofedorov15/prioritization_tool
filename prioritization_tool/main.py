import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from prioritization_tool.logic.MoSCoW import parser, moscow, moscow_report
from prioritization_tool.logic.Kano import kano, kano_report
import os



class PrioritizationTool:
    def __init__(self, root):
        self.root = root
        self.root.title("Requirements prioritization")
        self.root.geometry("1000x720")
        self.root.resizable(False, False)

        self.requirements_path = None
        self.weights_path = None
        self.kano_csv_path = None
        self.topsis_file_path = None
        self.fuzzy_type1_path = None
        self.topsis_intuitionistic_path = None
        self.fuzzy_delphi_type2_path = None
        self.delphi_intuitionistic_path = None
        self.ahp_type1_criteria_path = None
        self.ahp_type1_alternatives_path = None
        self.ahp_type1_weights_path = None
        self.ahp_type2_path  = None

        self.setup_style()
        self.show_method_selection_screen()

    def clear_window(self):
        for widget in self.root.winfo_children():
            widget.destroy()

    def setup_style(self):
        style = ttk.Style()
        style.theme_use("clam")

        # Default button style (smaller size)
        style.configure("TButton",
                        font=("Segoe UI", 10),  # Reduced font size
                        padding=6,  # Reduced padding
                        foreground="#ffffff",
                        background="#2980b9")

        style.map("TButton",
                  foreground=[('active', '#ffffff')],
                  background=[('active', '#1abc9c')])

        # Heading style
        style.configure("Header.TLabel",
                        font=("Segoe UI", 26, "bold"),
                        foreground="#2c3e50")

        # Information style
        style.configure("Info.TLabel",
                        font=("Segoe UI", 12),
                        foreground="#2f3640",
                        wraplength=800,
                        justify="center")

        # Status style
        style.configure("Status.TLabel",
                        font=("Segoe UI", 12),
                        foreground="#27ae60")

        # Exit button style
        style.configure("Exit.TButton",
                        font=("Segoe UI", 9, "bold"),  # Reduced font size
                        padding=4,  # Reduced padding
                        foreground="#ffffff",
                        background="#7f8c8d")

        style.map("Exit.TButton",
                  background=[('active', '#95a5a6')])

        # Small button style
        style.configure("Small.TButton",
                        font=("Segoe UI", 9),
                        padding=4,  # Small padding
                        foreground="#ffffff",
                        background="#2980b9")

        style.map("Small.TButton",
                  foreground=[('active', '#ffffff')],
                  background=[('active', '#1abc9c')])

    def show_method_selection_screen(self):
        self.clear_window()

        frame = ttk.Frame(self.root, padding=40)
        frame.pack(fill="both", expand=True)

        ttk.Label(
            frame,
            text="Automated requirements prioritization",
            style="Header.TLabel"
        ).pack(pady=(0, 30))

        description = (
            "This application automates requirements prioritization "
            "for software projects. Use it to decide which "
            "requirements to implement first and which can wait.\n\n"
            "The system supports 6 methods for analyzing requirements:\n"
            "• MoSCoW — quick triage by priority\n"
            "• Kano — user satisfaction\n"
            "• TOPSIS — distance to an ideal solution\n"
            "• Fuzzy TOPSIS — extended method for fuzzy data\n"
            "• Fuzzy Delphi — expert consensus\n"
            "• Fuzzy AHP — hierarchical ranking under uncertainty\n\n"
            "Select a method and upload your data to start the analysis:"
        )

        ttk.Label(frame, text=description, style="Info.TLabel").pack(pady=(0, 40))

        # Method buttons
        methods_frame = ttk.Frame(frame)
        methods_frame.pack()

        buttons = [
            ("📊 MoSCoW", self.show_moscow_screen),
            ("📈 Kano method", self.show_kano_screen),
            ("📐 TOPSIS", self.show_topsis_screen),
            ("🌫️ Fuzzy TOPSIS", self.show_fuzzy_topsis_screen),
            ("⚙️ Fuzzy Delphi", self.show_fuzzy_delphi_screen),
            ("📑 Fuzzy AHP", self.show_fuzzy_ahp_screen)
        ]

        for i, (text, command) in enumerate(buttons):
            btn = ttk.Button(methods_frame, text=text, command=command)
            btn.grid(row=i // 2, column=i % 2, padx=20, pady=12, ipadx=10, ipady=6, sticky="ew")
            methods_frame.columnconfigure(i % 2, weight=1)

        # Separate button frame "Exit"
        exit_frame = ttk.Frame(frame)
        exit_frame.pack(anchor="se", pady=(30, 0))  # Anchor to lower right

        exit_btn = ttk.Button(exit_frame,
                              text="❌ Quit application",
                              command=self.root.quit,
                              style="Exit.TButton")
        exit_btn.pack(side="right", padx=10, pady=10)

    def show_moscow_screen(self):
        self.clear_window()

        main_frame = ttk.Frame(self.root, padding=20)
        main_frame.pack(fill="both", expand=True)

        ttk.Label(main_frame, text="MoSCoW", style="Header.TLabel").pack(pady=(0, 20))

        content_frame = ttk.Frame(main_frame)
        content_frame.pack(fill="both", expand=True)

        # Left column
        left_frame = ttk.Frame(content_frame)
        left_frame.pack(side="left", fill="both", expand=True, padx=10)

        requirements_description = (
            "REQUIREMENTS FILE FORMAT (CSV)\n\n"
            "Mandatory requirements:\n"
            "• Quote column names in the first row\n"
            "• Required columns: \"Alternative\", \"Criterion\", \"Stakeholder\", \"Rating\"\n"
            "• Rating — e.g.: \"100% M\" or \"60% S, 40% C\"\n"
            "• Allowed rating combinations: M/S, S/C, C/W\n"
            "• Enclose values in quotes\n"
            "• Comma delimiter\n"
        )

        req_msg = tk.Message(left_frame, text=requirements_description, width=380, font=("Segoe UI", 9),
                             justify="left")
        req_msg.pack(pady=(0, 10))
        ttk.Button(left_frame, text="📁 Upload data", command=self.load_requirements).pack()

        # Right column
        right_frame = ttk.Frame(content_frame)
        right_frame.pack(side="left", fill="both", expand=True, padx=10)

        weights_description = (
            "WEIGHTS FILE FORMAT (CSV)\n\n"
            "Mandatory requirements:\n"
            "• Quote column names in the first row\n"
            "• Required columns: \"Stakeholder\" and \"Weight\"\n"
            "• Example row: \"S1\",\"1.5\"\n"
            "• Enclose values in quotes\n"
            "• Comma delimiter\n"
        )

        weights_msg = tk.Message(right_frame, text=weights_description, width=380, font=("Segoe UI", 9),
                                 justify="left")
        weights_msg.pack(pady=(0, 10))
        ttk.Button(right_frame, text="📁 Upload data", command=self.load_weights).pack()

        # Bottom toolbar
        bottom_frame = ttk.Frame(main_frame)
        bottom_frame.pack(fill="x", side="bottom", pady=(10, 5))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        ttk.Button(
            center_frame,
            text="✅ Generate report",
            command=self.run_moscow,
            style="TButton"
        ).pack(side="left", expand=True, padx=8, pady=5)

        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        self.status = ttk.Label(main_frame, text="", style="Status.TLabel")
        self.status.pack(side="bottom", pady=(5, 0))

    def show_kano_screen(self):
        self.clear_window()
        frame = ttk.Frame(self.root, padding=20)
        frame.pack(fill="both", expand=True)

        ttk.Label(frame, text="Kano model", style="Header.TLabel").pack(pady=(0, 10))

        description = (
            "KANO INPUT FORMAT (CSV)\n\n"
            "Requirements file (CSV): must contain 5 columns:\n"
            "  - Alternative\n"
            "  - Stakeholder\n"
            "  - Functional response (e.g.: \"Must-be\", \"Attractive\")\n"
            "  - Dysfunctional response (e.g.: \"Indifferent\", \"Reverse\")\n"
            "  - Weight (e.g.: \"1.0\", \"1.5\")\n\n"
            "First row of each file — quoted column headers, delimiter — comma.\n"
            "Value, for each column, must be quoted, delimiter — comma.\n\n"
            "Allowed response categories:\n"
            "Must-be, One-dimensional, Attractive, Indifferent, Reverse, Questionable.\n"
        )

        msg = tk.Message(frame, text=description, width=800, font=("Segoe UI", 9), justify="left")
        msg.pack(pady=(0, 15))

        ttk.Button(frame, text="📁 Upload data", command=self.load_kano_file).pack(pady=5)
        # Bottom toolbar
        bottom_frame = ttk.Frame(frame)
        bottom_frame.pack(fill="x", side="bottom", pady=(10, 5))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        ttk.Button(
            center_frame,
            text="✅ Generate report",
            command=self.run_kano,
            style="TButton"
        ).pack(side="left", expand=True, padx=5, pady=5)

        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        self.status = ttk.Label(frame, text="", style="Status.TLabel")
        self.status.pack(side="bottom", pady=(5, 0))

    def load_kano_file(self):
        path = filedialog.askopenfilename(title="Select CSV-Kano survey file", filetypes=[("CSV files", "*.csv")])
        if path:
            self.kano_csv_path = path
            self.status.config(text="✅ Requirements loaded.")

    def run_kano(self):
        if not self.kano_csv_path:
            messagebox.showwarning("⚠️ Warning", "Upload a CSV file before calculating.")
            return

        try:
            results = kano.process_kano_csv(self.kano_csv_path)
            kano_report.generate_kano_report(results, filename="output/kano_report.pdf")
            self.status.config(text="📄 Report saved to output/kano_report.pdf")
        except Exception as e:
            messagebox.showerror("❌ Error", str(e))

    def show_topsis_screen(self):
        self.clear_window()
        frame = ttk.Frame(self.root, padding=20)
        frame.pack(fill="both", expand=True)

        ttk.Label(frame, text="TOPSIS", style="Header.TLabel").pack(pady=(0, 10))

        description = (
            "NUMERIC RATINGS FILE FORMAT (CSV)\n\n"
            "Requirements file (CSV): must contain numeric criterion ratings for each alternative and a stakeholder weight:\n"
            "  - Alternative (e.g.: \"Social sign-in\")\n"
            "  - Security (e.g.: \"7\")\n"
            "  - Usability (e.g.: \"8\")\n"
            "  - Business value (e.g.: \"6\")\n"
            "  - Stakeholder Weight (e.g.: \"0.3\")\n\n"
            "First row of each file — quoted column headers, delimiter — comma.\n"
            "Value, for each column, must be quoted, delimiter — comma.\n"
            "Use the same scale for all numbers (e.g., from 1 to 10).\n"
        )

        msg = tk.Message(frame, text=description, width=800, font=("Segoe UI", 9), justify="left")
        msg.pack(pady=(0, 15))

        ttk.Button(frame, text="📁 Upload data", command=self.load_topsis_file, style="Small.TButton").pack(pady=3)

        # Bottom toolbar
        bottom_frame = ttk.Frame(frame)
        bottom_frame.pack(fill="x", side="bottom", pady=(10, 5))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        ttk.Button(
            center_frame,
            text="✅ Generate report",
            command=self.run_topsis,
            style="TButton"
        ).pack(side="left", expand=True, padx=5, pady=5)

        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        self.status = ttk.Label(frame, text="", style="Status.TLabel")
        self.status.pack(side="bottom", pady=(5, 0))


    def load_topsis_file(self):
        path = filedialog.askopenfilename(title="Select CSV file for TOPSIS", filetypes=[("CSV files", "*.csv")])
        if path:
            self.topsis_file_path = path
            self.status.config(text="✅ Requirements loaded.")

    def load_requirements(self):
        path = filedialog.askopenfilename(title="Select CSV containing requirements", filetypes=[("CSV files", "*.csv")])
        if path:
            self.requirements_path = path
            self.status.config(text="✅ Requirements loaded.")

    def load_weights(self):
        path = filedialog.askopenfilename(title="Select CSV with weights", filetypes=[("CSV files", "*.csv")])
        if path:
            self.weights_path = path
            self.status.config(text="✅ Weights loaded.")

    def run_moscow(self):
        if not self.requirements_path or not self.weights_path:
            messagebox.showwarning("⚠️ Warning", "Upload both CSV files before calculating.")
            return

        try:
            req_data = parser.load_requirements(self.requirements_path)
            weights = parser.load_weights(self.weights_path)
            results = moscow.calculate(req_data, weights)
            moscow_report.generate_pdf(results, filename="output/moscow_report.pdf")
            self.status.config(text="📄 Report saved to output/moscow_report.pdf")
        except Exception as e:
            messagebox.showerror("❌ Error", str(e))

    def run_topsis(self):
        if not self.topsis_file_path:
            messagebox.showwarning("⚠️ Warning", "First upload CSV file.")
            return

        try:
            from prioritization_tool.logic.TOPSIS import topsis_report
            from prioritization_tool.logic.TOPSIS import topsis
            results = topsis.process_topsis(self.topsis_file_path)
            topsis_report.generate_topsis_report(results)
            self.status.config(text="📄 Report saved to output/topsis_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", str(e))

    def show_fuzzy_topsis_screen(self):
        self.clear_window()
        frame = ttk.Frame(self.root, padding=20)
        frame.pack(fill="both", expand=True)

        ttk.Label(frame, text="Method Fuzzy TOPSIS", style="Header.TLabel").pack(pady=(0, 10))
        container = ttk.Frame(frame)
        container.pack(fill="both", expand=True)

        # Left column — Fuzzy TOPSIS Type-1
        left = ttk.Frame(container, padding=10)
        left.pack(side="left", fill="both", expand=True)
        ttk.Label(left, text="Fuzzy TOPSIS Type-1", style="SubHeader.TLabel").pack(pady=(0, 5))

        msg1 = tk.Message(
            left,
            text=(
                "REQUIREMENTS FILE FORMAT (CSV)\n\n"
                "Mandatory requirements:\n"
                "• Quote column names in the first row\n"
                "• First column is \"Alternative\" (requirement names)\n"
                "• Remaining columns are evaluation criteria\n"
                "• Quote all text ratings\n"
                "• Comma delimiter\n\n"
                "SUPPORTED RATINGS:\n"
                "Defined by the uploaded scale (e.g.: \"Very low\", \"Low\",\n"
                "\"Medium\", \"High\", \"Very high\")\n"
            ),
            width=500,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg1.pack(pady=(0, 5))
        ttk.Button(left, text="📁 Upload data", command=self.load_fuzzy_type1_file).pack(pady=5)

        msg_scale = tk.Message(
            left,
            text=(
                "SCALE FILE FORMAT (CSV)\n\n"
                "Required columns:\n"
                "1. \"Expert Rating\" - text rating\n"
                "2. \"Trapezoidal Number\" - in the format \"(a,b,c,d)\"\n"
            ),
            width=500,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg_scale.pack(pady=(5, 5))
        ttk.Button(left, text="📁 Upload data", command=self.load_fuzzy_scale_file).pack(pady=5)
        ttk.Button(left, text="✅ Generate report 1", command=self.run_fuzzy_topsis_type1).pack(pady=(10, 0))

        # Right column — Intuitionistic TOPSIS
        right = ttk.Frame(container, padding=10)
        right.pack(side="left", fill="both", expand=True)
        ttk.Label(right, text="Intuitionistic Fuzzy TOPSIS", style="SubHeader.TLabel").pack(pady=(0, 5))

        msg2 = tk.Message(
            right,
            text=(
                "REQUIREMENTS FILE FORMAT (CSV)\n\n"
                "Mandatory requirements:\n"
                "• Quote column names in the first row\n"
                "• First column is \"Alternative\" (requirement names)\n"
                "• Remaining columns are evaluation criteria\n"
                "• Quote all text ratings\n"
                "• Comma delimiter\n\n"
                "SUPPORTED RATINGS:\n"
                "• Very important, confident "
                "• Very important, uncertain "
                "• Important, confident\n"
                "• Important, uncertain "
                "• Medium, confident "
                "• Medium, uncertain\n"
                "• Less important, confident "
                "• Less important, uncertain "
                "• Unimportant, confident\n"
                "• Unimportant, uncertain\n"
            ),
            width=500,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg2.pack(pady=(0, 5))
        ttk.Button(right, text="📁 Upload data", command=self.load_intuitionistic_file).pack(pady=5)

        msg_ifs_scale = tk.Message(
            right,
            text=(
                "SCALE FILE FORMAT (CSV)\n\n"
                "Required columns:\n"
                "1. \"Expert Rating\" - text rating\n"
                "2. \"Membership Degree\" - number 0.0-1.0\n"
                "3. \"Non-membership Degree\" - number 0.0-1.0\n"
                "4. \"Hesitancy Degree\" - number 0.0-1.0\n\n"
                "REQUIREMENTS:\n"
                "Quote all values, comma delimiter\n"
                "First row contains column headers, Sum (μ + ν + π) ≤ 1.0 for each row\n"
            ),
            width=500,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg_ifs_scale.pack(pady=(5, 5))
        ttk.Button(right, text="📁 Upload data", command=self.load_ifs_scale_file).pack(pady=5)
        ttk.Button(right, text="✅ Generate report 2", command=self.run_fuzzy_topsis_type2).pack(pady=(10, 0))

        # Bottom toolbar
        bottom_frame = ttk.Frame(frame)
        bottom_frame.pack(fill="x", pady=(15, 0))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        # Button "Generate combined report" centered
        ttk.Button(
            center_frame,
            text="✅ Generate combined report",
            command=self.run_fuzzy_topsis_combined,
            style="TButton"
        ).pack(side="left", expand=True, padx=5, pady=5)

        # Button "Back" right
        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        # Status
        self.status = ttk.Label(frame, text="", style="Status.TLabel")
        self.status.pack(pady=(10, 0))

    def run_fuzzy_topsis_type1(self):
        if not self.fuzzy_type1_path or not hasattr(self, 'fuzzy_scale_path'):
            messagebox.showwarning("⚠️ Warning", "Upload both files for Fuzzy TOPSIS Type-1")
            return

        try:
            from prioritization_tool.logic.fuzzy_topsis import calculate_fuzzy_topsis
            from prioritization_tool.logic.fuzzy_topsis_report import generate_single_report

            results = calculate_fuzzy_topsis(self.fuzzy_type1_path, self.fuzzy_scale_path)
            generate_single_report(results, "Fuzzy TOPSIS Type-1", "output/fuzzy_topsis_type1_report.pdf")
            self.status.config(text="📄 Report saved: output/fuzzy_topsis_type1_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def run_fuzzy_topsis_type2(self):
        if not self.topsis_intuitionistic_path or not hasattr(self, 'ifs_scale_path'):
            messagebox.showwarning("⚠️ Warning", "Upload both files for Intuitionistic Fuzzy TOPSIS")
            return

        try:
            from prioritization_tool.logic.intuitionistic_topsis import calculate_ifs_topsis
            from prioritization_tool.logic.fuzzy_topsis_report import generate_single_report

            results = calculate_ifs_topsis(self.topsis_intuitionistic_path, self.ifs_scale_path)
            generate_single_report(results, "Intuitionistic Fuzzy TOPSIS", "output/fuzzy_topsis_type2_report.pdf")
            self.status.config(text="📄 Report saved: output/fuzzy_topsis_type2_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def run_fuzzy_topsis_combined(self):
        if not all([hasattr(self, 'fuzzy_type1_path'),
                    hasattr(self, 'fuzzy_scale_path'),
                    hasattr(self, 'topsis_intuitionistic_path'),
                    hasattr(self, 'ifs_scale_path')]):
            messagebox.showwarning("⚠️ Warning", "Upload all files to generate a combined report")
            return

        try:
            from prioritization_tool.logic.fuzzy_topsis import calculate_fuzzy_topsis
            from prioritization_tool.logic.intuitionistic_topsis import calculate_ifs_topsis
            from prioritization_tool.logic.fuzzy_topsis_report import generate_combined_report

            results_type1 = calculate_fuzzy_topsis(self.fuzzy_type1_path, self.fuzzy_scale_path)
            results_type2 = calculate_ifs_topsis(self.topsis_intuitionistic_path, self.ifs_scale_path)

            generate_combined_report(results_type1, results_type2)
            self.status.config(text="📄 Combined report saved: output/fuzzy_topsis_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def load_fuzzy_type1_file(self):
        path = filedialog.askopenfilename(
            title="Upload the file for Fuzzy TOPSIS Type-1",
            filetypes=[("CSV files", "*.csv")]
        )
        if path:
            self.fuzzy_type1_path = path
            self.status.config(text="✅ Requirements file 1 loaded.")

    def load_ifs_scale_file(self):
        path = filedialog.askopenfilename(
            title="Upload the scale for Intuitionistic Fuzzy TOPSIS",
            filetypes=[("CSV files", "*.csv")]
        )
        if path:
            self.ifs_scale_path = path
            self.status.config(text="✅ Scale file 2 loaded.")

    def load_intuitionistic_file(self):
        path = filedialog.askopenfilename(
            title="Upload the file for Intuitionistic TOPSIS",
            filetypes=[("CSV files", "*.csv")]
        )
        if path:
            self.topsis_intuitionistic_path = path
            self.status.config(text="✅ Requirements file 2 loaded.")
    def load_fuzzy_scale_file(self):
        path = filedialog.askopenfilename(
            title="Upload the rating scale for Fuzzy TOPSIS",
            filetypes=[("CSV files", "*.csv")]
        )
        if path:
            self.fuzzy_scale_path = path
            self.status.config(text="✅ Scale file 1 loaded.")

    def run_fuzzy_topsis(self):
        if not self.fuzzy_type1_path or not hasattr(self, 'fuzzy_scale_path'):
            messagebox.showwarning("⚠️ Warning", "Upload files for Fuzzy TOPSIS")
            return

        if not self.topsis_intuitionistic_path or not hasattr(self, 'ifs_scale_path'):
            messagebox.showwarning("⚠️ Warning", "Upload files for Intuitionistic TOPSIS")
            return

        try:
            from logic.fuzzy_topsis import calculate_fuzzy_topsis
            from logic.intuitionistic_topsis import calculate_ifs_topsis
            from logic.fuzzy_topsis_report import generate_combined_report

            results_type1 = calculate_fuzzy_topsis(self.fuzzy_type1_path, self.fuzzy_scale_path)
            results_ifs = calculate_ifs_topsis(self.topsis_intuitionistic_path, self.ifs_scale_path)

            generate_combined_report(
                fuzzy_results=results_type1,  # Corrected parameter name
                ifs_results=results_ifs
            )

            self.status.config(text="📄 Report saved: output/fuzzy_topsis_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def show_fuzzy_delphi_screen(self):
        self.clear_window()
        frame = ttk.Frame(self.root, padding=20)
        frame.pack(fill="both", expand=True)

        ttk.Label(frame, text="Method Fuzzy Delphi", style="Header.TLabel").pack(pady=(0, 10))

        container = ttk.Frame(frame)
        container.pack(fill="both", expand=True)

        # Left column — Fuzzy Delphi Type-2
        left = ttk.Frame(container, padding=10)
        left.pack(side="left", fill="both", expand=True)

        ttk.Label(left, text="Fuzzy Delphi Type-2", style="SubHeader.TLabel").pack(pady=(0, 5))

        msg1 = tk.Message(
            left,
            text=(
                "REQUIREMENTS FILE FORMAT (CSV)\n\n"
                "Required columns:\n"
                "• Alternative\n"
                "• Expert\n"
                "• Expert Weight\n"
                "• Evaluation criteria (one or more)\n\n"
                "Rating format:\n"
                "\"Confidence – Linguistic rating\"\n"
                "Example: \"High confidence – High\"\n\n"
                "Allowed ratings:\n"
                "• Confidence: Very high, High, Medium, Low\n"
                "• Linguistic ratings: Very low, Low, Medium, High, Very high\n"
            ),
            width=380,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg1.pack(pady=(0, 5))
        ttk.Button(left, text="📁 Upload data", command=self.load_fuzzy_delphi_file, style="Small.TButton").pack(
            pady=5)
        ttk.Button(left, text="✅ Generate report 1", command=self.run_fuzzy_delphi_type2).pack(pady=(10, 0))

        # Right column — Intuitionistic Delphi
        right = ttk.Frame(container, padding=10)
        right.pack(side="left", fill="both", expand=True)

        ttk.Label(right, text="Intuitionistic Delphi", style="SubHeader.TLabel").pack(pady=(0, 5))

        msg2 = tk.Message(
            right,
            text=(
                "REQUIREMENTS FILE FORMAT (CSV)\n\n"
                "Required columns:\n"
                "• Alternative\n"
                "• Expert\n"
                "• Expert Weight\n"
                "• Evaluation criteria (one or more)\n\n"
                "Rating format:\n"
                "\"(μ, ν, π)\" where:\n"
                "• μ - membership degree (0-1)\n"
                "• ν - non-membership degree (0-1)\n"
                "• π - hesitancy degree (0-1)\n\n"
                "Example: \"(0.7, 0.2, 0.1)\"\n"
                "Sum (μ + ν + π) must be ≤ 1.0\n"
            ),
            width=380,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg2.pack(pady=(0, 5))
        ttk.Button(right, text="📁 Upload data", command=self.load_delphi_ifs_file, style="Small.TButton").pack(
            pady=5)
        ttk.Button(right, text="✅ Generate report 2", command=self.run_fuzzy_delphi_ifs).pack(pady=(10, 0))

        # Bottom toolbar
        bottom_frame = ttk.Frame(frame)
        bottom_frame.pack(fill="x", pady=(15, 0))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        # Button "Generate combined report" centered
        ttk.Button(
            center_frame,
            text="✅ Generate combined report",
            command=self.run_fuzzy_delphi_combined,
            style="TButton"
        ).pack(side="left", expand=True, padx=5, pady=5)

        # Button "Back" right
        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        # Status
        self.status = ttk.Label(frame, text="", style="Status.TLabel")
        self.status.pack(pady=(10, 0))


    def load_fuzzy_delphi_file(self):
        path = filedialog.askopenfilename(title="Upload file Fuzzy Delphi Type-2",
                                          filetypes=[("CSV files", "*.csv")])
        if path:
            self.fuzzy_delphi_path = path
            self.status.config(text="✅ Requirements file 1 loaded.")

    def load_delphi_ifs_file(self):
        path = filedialog.askopenfilename(title="Upload an Intuitionistic Delphi file",
                                          filetypes=[("CSV files", "*.csv")])
        if path:
            self.delphi_ifs_path = path
            self.status.config(text="✅ Requirements file 2 loaded.")

    def run_fuzzy_delphi_type2(self):
        if not self.fuzzy_delphi_path:
            messagebox.showwarning("⚠️ Warning", "Upload the file for Fuzzy Delphi Type-2")
            return

        try:
            from prioritization_tool.logic.fuzzy_delphi import process_fuzzy_delphi
            from prioritization_tool.logic.delphi_report import generate_single_report

            results = process_fuzzy_delphi(self.fuzzy_delphi_path)
            generate_single_report(results, "Fuzzy Delphi Type-2", "output/delphi_type2_report.pdf")
            self.status.config(text="📄 Report saved: output/delphi_type2_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def run_fuzzy_delphi_ifs(self):
        if not self.delphi_ifs_path:
            messagebox.showwarning("⚠️ Warning", "Upload the file for Intuitionistic Delphi")
            return

        try:
            from prioritization_tool.logic.fuzzy_delphi import process_delphi_ifs
            from prioritization_tool.logic.delphi_report import generate_single_report

            results = process_delphi_ifs(self.delphi_ifs_path)
            generate_single_report(results, "Intuitionistic Delphi", "output/delphi_ifs_report.pdf")
            self.status.config(text="📄 Report saved: output/delphi_ifs_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def run_fuzzy_delphi_combined(self):
        if not self.fuzzy_delphi_path or not self.delphi_ifs_path:
            messagebox.showwarning("⚠️ Warning", "Upload both files to generate a combined report")
            return

        try:
            from prioritization_tool.logic.fuzzy_delphi import process_fuzzy_delphi, process_delphi_ifs
            from prioritization_tool.logic.delphi_report import generate_combined_report

            results_type2 = process_fuzzy_delphi(self.fuzzy_delphi_path)
            results_ifs = process_delphi_ifs(self.delphi_ifs_path)

            generate_combined_report(results_type2, results_ifs)
            self.status.config(text="📄 Combined report saved: output/fuzzy_delphi_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def show_fuzzy_ahp_screen(self):
        self.clear_window()
        frame = ttk.Frame(self.root, padding=20)
        frame.pack(fill="both", expand=True)

        ttk.Label(frame, text="Method Fuzzy AHP", style="Header.TLabel").pack(pady=(0, 10))

        container = ttk.Frame(frame)
        container.pack(fill="both", expand=True)

        # Left column — Fuzzy AHP Type-1
        left = ttk.Frame(container, padding=10)
        left.pack(side="left", fill="both", expand=True)

        ttk.Label(left, text="Fuzzy AHP Type-1", style="SubHeader.TLabel").pack(pady=(0, 5))

        # Criteria notes
        msg_criteria = tk.Message(
            left,
            text=(
                "CRITERIA FILE FORMAT (CSV)\n\n"
                "• Pairwise criterion comparison matrix\n"
                "• Values: \"1\", \"2\", ..., \"9\" or \"1/2\", \"1/3\", ..., \"1/9\""
            ),
            width=380,
            font=("Segoe UI", 10),
            justify="left"
        )
        msg_criteria.pack(pady=(0, 5))

        ttk.Button(left, text="📁 Upload data 1", command=self.load_fuzzy_ahp_criteria_file,
                   style="Small.TButton").pack(pady=(0, 10))

        # Alternative notes
        msg_alternatives = tk.Message(
            left,
            text=(
                "ALTERNATIVES FILE FORMAT (CSV)\n\n"
                "• Alternative ratings by criterion\n"
                "• Value format: \"(a, b, c)\" (triples of numbers)"
            ),
            width=380,
            font=("Segoe UI", 10),
            justify="left"
        )
        msg_alternatives.pack(pady=(0, 5))

        ttk.Button(left, text="📁 Upload data 2", command=self.load_fuzzy_ahp_alternatives_file,
                   style="Small.TButton").pack(pady=(0, 10))

        # Expert weight notes
        msg_weights = tk.Message(
            left,
            text=(
                "EXPERT WEIGHTS FILE FORMAT (CSV)\n\n"
                "• Columns: Expert, Weight\n"
                "• Weights must sum to 1.0"
            ),
            width=380,
            font=("Segoe UI", 10),
            justify="left"
        )
        msg_weights.pack(pady=(0, 5))

        ttk.Button(left, text="📁 Upload data 3", command=self.load_fuzzy_ahp_weights_file,
                   style="Small.TButton").pack(pady=(0, 10))

        # Generate report button Type-1
        ttk.Button(left, text="✅ Generate report 1", command=self.run_fuzzy_ahp_type1, style="TButton").pack(
            pady=(10, 0))

        # Right column — Fuzzy AHP Type-2
        right = ttk.Frame(container, padding=10)
        right.pack(side="left", fill="both", expand=True)

        ttk.Label(right, text="Fuzzy AHP Type-2", style="SubHeader.TLabel").pack(pady=(0, 5))

        msg2 = tk.Message(
            right,
            text=(
                "CRITERIA FILE FORMAT (CSV)\n\n"
                "• Expert pairwise ratings\n"
                "• Columns: Expert, Weight, Criterion1>Criterion2, ...\n"
                "• Linguistic ratings:\n"
                "  \"Equal\", \"Weak\", \"Moderate\",\n"
                "  \"Strong\", \"Absolute\"\n\n"
                "Example:\n"
                "\"Expert1\",\"0.3\",\"Weak\",\"Moderate\",..."
            ),
            width=380,
            font=("Segoe UI", 9),
            justify="left"
        )
        msg2.pack(pady=(0, 5))
        ttk.Button(right, text="📁 Upload data", command=self.load_fuzzy_ahp_type2_file,
                   style="Small.TButton").pack(pady=5)
        ttk.Button(right, text="✅ Generate report 2", command=self.run_fuzzy_ahp_type2, style="TButton").pack(
            pady=(10, 0))

        # Bottom toolbar
        bottom_frame = ttk.Frame(frame)
        bottom_frame.pack(fill="x", pady=(15, 0))
        center_frame = ttk.Frame(bottom_frame)
        center_frame.pack(side="left", padx=(20, 0))

        # Button "Generate combined report" centered
        ttk.Button(
            center_frame,
            text="✅ Generate combined report",
            command=self.run_fuzzy_ahp_combined,
            style="TButton"
        ).pack(side="left", expand=True, padx=5, pady=5)

        # Button "Back" right
        ttk.Button(
            bottom_frame,
            text="🔙 Go back",
            command=self.show_method_selection_screen,
            style="Exit.TButton"
        ).pack(side="right", padx=5, pady=5)

        # Status
        self.status = ttk.Label(frame, text="", style="Status.TLabel")
        self.status.pack(pady=(10, 0))

    def load_fuzzy_ahp_criteria_file(self):
        path = filedialog.askopenfilename(
            title="Upload the pairwise criterion comparison matrix (Fuzzy AHP Type-1)",
            filetypes=[("CSV files", "*.csv")])
        if path:
            self.ahp_type1_criteria_path = path
            self.status.config(text="✅ Criteria file 1 loaded.")

    def load_fuzzy_ahp_alternatives_file(self):
        path = filedialog.askopenfilename(title="Upload alternative ratings (Fuzzy AHP Type-1)",
                                          filetypes=[("CSV files", "*.csv")])
        if path:
            self.ahp_type1_alternatives_path = path
            self.status.config(text="✅ Alternatives loaded.")

    def load_fuzzy_ahp_weights_file(self):
        path = filedialog.askopenfilename(title="Upload expert weights (Fuzzy AHP Type-1)",
                                          filetypes=[("CSV files", "*.csv")])
        if path:
            self.ahp_type1_weights_path = path
            self.status.config(text="✅ Weights loaded.")

    def load_fuzzy_ahp_type2_file(self):
        path = filedialog.askopenfilename(title="Upload expert pairwise comparisons (Fuzzy AHP Type-2)",
                                          filetypes=[("CSV files", "*.csv")])
        if path:
            self.ahp_type2_path = path
            self.status.config(text="✅ Criteria file 2 loaded.")

    def run_fuzzy_ahp_type1(self):
        try:
            from prioritization_tool.logic.fuzzy_ahp import process_fuzzy_ahp_type1
            from prioritization_tool.logic.fuzzy_ahp_report import generate_single_report

            if not all([self.ahp_type1_criteria_path,
                        self.ahp_type1_alternatives_path,
                        self.ahp_type1_weights_path]):
                raise ValueError("Some files are missing")

            results = process_fuzzy_ahp_type1(
                self.ahp_type1_criteria_path,
                self.ahp_type1_alternatives_path,
                self.ahp_type1_weights_path
            )

            generate_single_report(results, "Fuzzy AHP Type-1", "output/fuzzy_ahp_type1_report.pdf")
            self.status.config(text="📄 Report saved: output/fuzzy_ahp_type1_report.pdf")

        except Exception as e:
            error_msg = f"Error: {str(e)}\nCheck:\n1. File format\n2. Input values"
            messagebox.showerror("Processing error", error_msg)
            self.status.config(text="❌ Report generation error")


    def run_fuzzy_ahp_type2(self):
        if not self.ahp_type2_path:
            messagebox.showwarning("⚠️ Warning", "Upload the file for Fuzzy AHP Type-2")
            return

        try:
            from prioritization_tool.logic.fuzzy_ahp import process_fuzzy_ahp_type2
            from prioritization_tool.logic.fuzzy_ahp_report import generate_single_report

            results = process_fuzzy_ahp_type2(self.ahp_type2_path)
            generate_single_report(results, "Fuzzy AHP Type-2", "output/fuzzy_ahp_type2_report.pdf")
            self.status.config(text="📄 Report saved: output/fuzzy_ahp_type2_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")

    def run_fuzzy_ahp_combined(self):
        if not all([self.ahp_type1_criteria_path,
                    self.ahp_type1_alternatives_path,
                    self.ahp_type1_weights_path,
                    self.ahp_type2_path]):
            messagebox.showwarning("⚠️ Warning", "Upload all files to generate a combined report")
            return

        try:
            from prioritization_tool.logic.fuzzy_ahp import process_fuzzy_ahp_type1, process_fuzzy_ahp_type2
            from prioritization_tool.logic.fuzzy_ahp_report import generate_combined_report

            results_type1 = process_fuzzy_ahp_type1(
                self.ahp_type1_criteria_path,
                self.ahp_type1_alternatives_path,
                self.ahp_type1_weights_path
            )
            results_type2 = process_fuzzy_ahp_type2(self.ahp_type2_path)

            generate_combined_report(results_type1, results_type2)
            self.status.config(text="📄 Combined report saved: output/fuzzy_ahp_report.pdf")
        except Exception as e:
            messagebox.showerror("Error", f"Processing error: {str(e)}")


if __name__ == "__main__":
    root = tk.Tk()
    app = PrioritizationTool(root)
    root.mainloop()
