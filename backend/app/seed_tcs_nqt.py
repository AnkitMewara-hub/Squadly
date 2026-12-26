"""Idempotent seed script for the Complete TCS NQT Question Book (Ninja · Digital · Prime).

Chapters 0 through 9:
- Ch 0: TCS I/O Parsing Drills (Q0.1–Q0.8) — all runnable in Stdin Mode
- Ch 1: Numbers & Math Logic (Q1.1–Q1.22)
- Ch 2: Arrays (Q2.1–Q2.22)
- Ch 3: Strings (Q3.1–Q3.22)
- Ch 4: Hashing, Two Pointers, Sorting & Binary Search (Q4.1–Q4.12)
- Ch 5: 2D Arrays / Matrices (Q5.1–Q5.10)
- Ch 6: Classic TCS NQT Story / Simulation PYQs (Q6.1–Q6.18) — key PYQs runnable in Stdin Mode
- Ch 7: Digital & Prime DSA Patterns (Q7.1–Q7.31)
- Ch 8: Interview SQL, OOP & CS Flashcards (I.1–I.15)
- Ch 9: 3 Timed Mock Sets (Mock 1, Mock 2, Mock 3)

Run via:
    python -m app.seed_tcs_nqt
"""

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models import (
    CompanyChapter,
    CompanyMockSet,
    CompanyQuestion,
    CompanyTrack,
)

STDIN_STARTER = {
    "Python": "import sys\n\ndef main():\n    data = sys.stdin.read().strip().split()\n    if not data:\n        return\n    # TODO: parse stdin and print exact output\n\nif __name__ == '__main__':\n    main()\n",
    "C++": "#include <iostream>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // TODO: read stdin and print exact output\n    return 0;\n}\n",
    "Java": "import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // TODO: read stdin and print exact output\n    }\n}\n",
}


def _q(
    code: str,
    title: str,
    role: str = "Ninja",
    pattern: str = "Logic",
    difficulty: str = "Easy",
    complexity: str = "O(n) | O(1)",
    desc: str = "",
    stdin_mode: bool = True,
    samples: list | None = None,
    tests: list | None = None,
    answer: str | None = None,
    linked_slug: str | None = None,
    starter: dict | None = None,
) -> dict:
    effective_stdin = False if (linked_slug and not samples and not tests) else stdin_mode
    return {
        "code": code,
        "title": title,
        "role_tag": role,
        "pattern_tag": pattern,
        "difficulty": difficulty,
        "complexity_target": complexity,
        "description": desc or f"TCS NQT ({role}) practice question: {title}. {'Solve using the linked coding template.' if linked_slug and not effective_stdin else 'Read carefully from stdin and print the exact required output.'}",
        "is_stdin_mode": effective_stdin,
        "starter_code": starter or STDIN_STARTER,
        "sample_cases": samples or [],
        "test_cases": tests or [],
        "sql_or_cs_answer": answer,
        "linked_problem_slug": linked_slug,
    }


def _sc(stdin_text: str, expected: str, explanation: str = "") -> dict:
    return {
        "stdin": stdin_text,
        "input": stdin_text,
        "expected": expected,
        "output": expected,
        "explanation": explanation,
    }


CHAPTERS_DATA = [
    # ---------- CHAPTER 0: TCS I/O Parsing Drills ----------
    {
        "chapter_number": 0,
        "title": "TCS I/O Parsing Drills",
        "subtitle": "Start here — TCS NQT gives NO function template. Master raw stdin parsing & exact stdout formatting.",
        "is_interview_only": False,
        "questions": [
            _q(
                "Q0.1", "Read N followed by N space-separated integers & print sum",
                "Ninja", "Stdin Parsing", "Easy", "O(n) | O(1)",
                "Line 1 contains integer `N`. Line 2 contains `N` space-separated integers. Print their sum.",
                True,
                [_sc("5\n1 2 3 4 5", "15", "1+2+3+4+5 = 15"), _sc("3\n-2 10 4", "12")],
                [_sc("5\n1 2 3 4 5", "15"), _sc("3\n-2 10 4", "12"), _sc("1\n42", "42"), _sc("4\n0 0 0 0", "0")],
            ),
            _q(
                "Q0.2", "Parse unknown-count space-separated integers until EOF",
                "Ninja", "Stdin Parsing", "Easy", "O(n) | O(1)",
                "Read all space/newline-separated integers until EOF (no `N` provided) and print the maximum value.",
                True,
                [_sc("4 19 2 7 15", "19"), _sc("-5 -1 -9", "-1")],
                [_sc("4 19 2 7 15", "19"), _sc("-5 -1 -9", "-1"), _sc("100", "100")],
            ),
            _q(
                "Q0.3", "Parse comma-separated integers and print sorted",
                "Ninja", "Stdin Parsing", "Easy", "O(n log n) | O(n)",
                "Input is a single line of comma-separated integers (e.g. `5,2,9,1`). Print them sorted ascending, space-separated.",
                True,
                [_sc("5,2,9,1", "1 2 5 9"), _sc("10,-3,4", "-3 4 10")],
                [_sc("5,2,9,1", "1 2 5 9"), _sc("10,-3,4", "-3 4 10"), _sc("7", "7")],
            ),
            _q(
                "Q0.4", "Parse bracketed array literal [1, 2, 3] & print average (2 decimals)",
                "Ninja", "Stdin Parsing", "Easy", "O(n) | O(n)",
                "TCS sometimes passes arrays like `[10, 20, 30]`. Strip brackets/spaces, compute average, and print rounded to exactly 2 decimal places (`:.2f`).",
                True,
                [_sc("[10, 20, 30]", "20.00"), _sc("[1, 2, 2]", "1.67")],
                [_sc("[10, 20, 30]", "20.00"), _sc("[1, 2, 2]", "1.67"), _sc("[5]", "5.00")],
            ),
            _q(
                "Q0.5", "Read full line string with spaces & reverse words",
                "Ninja", "Stdin Parsing", "Easy", "O(n) | O(n)",
                "Read one full line (may include leading/trailing or multiple spaces). Print the words in reverse order separated by a single space.",
                True,
                [_sc("hello world tcs", "tcs world hello"), _sc("  one   two  ", "two one")],
                [_sc("hello world tcs", "tcs world hello"), _sc("  one   two  ", "two one"), _sc("solo", "solo")],
            ),
            _q(
                "Q0.6", "Read mixed integer + string + float line (key-value drill)",
                "Ninja", "Stdin Parsing", "Easy", "O(1) | O(1)",
                "Input line has `NAME QTY PRICE`. Print `NAME: TOTAL` where `TOTAL = QTY * PRICE` formatted to 2 decimal places.",
                True,
                [_sc("Pen 4 12.5", "Pen: 50.00"), _sc("Book 2 99.25", "Book: 198.50")],
                [_sc("Pen 4 12.5", "Pen: 50.00"), _sc("Book 2 99.25", "Book: 198.50"), _sc("Eraser 10 1.5", "Eraser: 15.00")],
            ),
            _q(
                "Q0.7", "Read R x C matrix from stdin & print total sum",
                "Ninja", "Stdin Parsing", "Easy", "O(R*C) | O(1)",
                "Line 1 gives `R C`. Next `R` lines each contain `C` integers. Print the sum of all matrix elements.",
                True,
                [_sc("2 3\n1 2 3\n4 5 6", "21"), _sc("1 1\n-7", "-7")],
                [_sc("2 3\n1 2 3\n4 5 6", "21"), _sc("1 1\n-7", "-7"), _sc("2 2\n10 20\n30 40", "100")],
            ),
            _q(
                "Q0.8", "Multiple test cases T on first line (print YES/NO per line)",
                "Ninja", "Stdin Parsing", "Easy", "O(T) | O(1)",
                "Line 1 contains `T`. Each of the next `T` lines has an integer `X`. Print `EVEN` if `X` is even, else `ODD`, one per line.",
                True,
                [_sc("3\n4\n7\n0", "EVEN\nODD\nEVEN")],
                [_sc("3\n4\n7\n0", "EVEN\nODD\nEVEN"), _sc("2\n-3\n-8", "ODD\nEVEN")],
            ),
        ],
    },
    # ---------- CHAPTER 1: Numbers & Math Logic ----------
    {
        "chapter_number": 1,
        "title": "Numbers & Math Logic",
        "subtitle": "Core Ninja/Digital arithmetic: primes, digits, GCD/LCM, base conversion, and number series.",
        "is_interview_only": False,
        "questions": [
            _q(
                "Q1.1", "Check Prime Number", "Ninja", "Math & Divisibility", "Easy", "O(sqrt(n)) | O(1)",
                "Read integer `n`. Print `PRIME` if `n` is prime, else `NOT PRIME`.",
                True,
                [_sc("7", "PRIME"), _sc("1", "NOT PRIME")],
                [_sc("7", "PRIME"), _sc("1", "NOT PRIME"), _sc("2", "PRIME"), _sc("25", "NOT PRIME"), _sc("97", "PRIME")],
            ),
            _q("Q1.2", "Print All Primes in Range [L, R]", "Ninja", "Sieve / Math", "Easy", "O(n log log n) | O(n)"),
            _q(
                "Q1.3", "Check Armstrong Number", "Ninja", "Digit Math", "Easy", "O(d) | O(1)",
                "Read integer `n`. Print `YES` if the sum of each digit raised to the power of digit count equals `n`, else `NO`.",
                True,
                [_sc("153", "YES"), _sc("123", "NO")],
                [_sc("153", "YES"), _sc("123", "NO"), _sc("9474", "YES"), _sc("370", "YES")],
            ),
            _q(
                "Q1.4", "Check Palindrome Number", "Ninja", "Digit Math", "Easy", "O(d) | O(1)",
                "Read integer `n`. Print `YES` if it reads the same forwards and backwards, else `NO` (negative numbers are `NO`).",
                True,
                [_sc("1221", "YES"), _sc("-121", "NO")],
                [_sc("1221", "YES"), _sc("-121", "NO"), _sc("12321", "YES"), _sc("10", "NO")],
            ),
            _q(
                "Q1.5", "Reverse Digits of an Integer", "Ninja", "Digit Math", "Easy", "O(d) | O(1)",
                "Read integer `n` and print its digits reversed (preserving sign, dropping leading zeros).",
                True,
                [_sc("1200", "21"), _sc("-456", "-654")],
                [_sc("1200", "21"), _sc("-456", "-654"), _sc("0", "0")],
            ),
            _q("Q1.6", "Sum of Digits Until Single Digit (Digital Root)", "Ninja", "Math", "Easy", "O(1) | O(1)"),
            _q("Q1.7", "Strong Number (Sum of Factorial of Digits)", "Ninja", "Digit Math", "Easy", "O(d) | O(1)"),
            _q("Q1.8", "Perfect Number Check", "Ninja", "Divisors", "Easy", "O(sqrt(n)) | O(1)"),
            _q("Q1.9", "Automorphic Number Check", "Ninja", "Digit Math", "Easy", "O(d) | O(1)"),
            _q("Q1.10", "Harshad / Niven Number Check", "Ninja", "Digit Math", "Easy", "O(d) | O(1)"),
            _q(
                "Q1.11", "GCD & LCM of Two Numbers", "Ninja", "Euclidean Algorithm", "Easy", "O(log min(a,b)) | O(1)",
                "Read two positive integers `a b`. Print `GCD LCM` separated by a single space.",
                True,
                [_sc("12 18", "6 36"), _sc("7 13", "1 91")],
                [_sc("12 18", "6 36"), _sc("7 13", "1 91"), _sc("10 10", "10 10")],
            ),
            _q("Q1.12", "Nth Fibonacci Number (Iterative)", "Ninja", "Iterative DP", "Easy", "O(n) | O(1)", linked_slug="climbing-stairs"),
            _q("Q1.13", "Factorial & Trailing Zeros in N!", "Digital", "Math", "Medium", "O(log_5 n) | O(1)"),
            _q("Q1.14", "Check Leap Year (Gregorian Rules)", "Ninja", "Conditionals", "Easy", "O(1) | O(1)"),
            _q("Q1.15", "Binary to Decimal & Decimal to Binary", "Ninja", "Base Conversion", "Easy", "O(log n) | O(1)"),
            _q("Q1.16", "Octal to Binary / Hex to Decimal", "Digital", "Base Conversion", "Medium", "O(d) | O(1)"),
            _q("Q1.17", "Prime Factorization of N", "Ninja", "Math", "Easy", "O(sqrt(n)) | O(1)"),
            _q("Q1.18", "Count Divisors & Sum of Divisors", "Ninja", "Divisors", "Easy", "O(sqrt(n)) | O(1)"),
            _q("Q1.19", "Sum of AP & GP Series", "Ninja", "Math Formula", "Easy", "O(1) | O(1)"),
            _q("Q1.20", "Express N as Sum of Two Prime Numbers", "Digital", "Math & Primes", "Medium", "O(n sqrt(n)) | O(1)"),
            _q("Q1.21", "Find Missing Number in 1..N (XOR / Gauss)", "Ninja", "Bit / Math", "Easy", "O(n) | O(1)"),
            _q("Q1.22", "Replace All 0s With 5s in an Integer", "Ninja", "Digit Math", "Easy", "O(d) | O(1)"),
        ],
    },
    # ---------- CHAPTER 2: Arrays ----------
    {
        "chapter_number": 2,
        "title": "Arrays",
        "subtitle": "Most heavily tested TCS NQT section: rotation, equilibrium, frequency, subarrays, and single-pass scans.",
        "is_interview_only": False,
        "questions": [
            _q("Q2.1", "Smallest & Largest Element in Array", "Ninja", "Single Pass", "Easy", "O(n) | O(1)"),
            _q("Q2.2", "Second Smallest & Second Largest Element", "Ninja", "Single Pass", "Easy", "O(n) | O(1)"),
            _q("Q2.3", "Reverse an Array In-Place", "Ninja", "Two Pointers", "Easy", "O(n) | O(1)"),
            _q("Q2.4", "Count Frequency of Each Element", "Ninja", "Hashing", "Easy", "O(n) | O(n)"),
            _q("Q2.5", "Rearrange Array in Increasing-Decreasing Order", "Ninja", "Sorting", "Easy", "O(n log n) | O(1)"),
            _q("Q2.6", "Rotate Array Left/Right by K Steps", "Digital", "Reversal Algorithm", "Medium", "O(n) | O(1)"),
            _q("Q2.7", "Move All Zeros to the End (Preserve Order)", "Ninja", "Two Pointers", "Easy", "O(n) | O(1)"),
            _q("Q2.8", "Remove Duplicates from Sorted Array", "Ninja", "Two Pointers", "Easy", "O(n) | O(1)"),
            _q("Q2.9", "Remove Duplicates from Unsorted Array", "Ninja", "Hash Set", "Easy", "O(n) | O(n)"),
            _q("Q2.10", "Find All Repeating & Non-Repeating Elements", "Ninja", "Hashing", "Easy", "O(n) | O(n)"),
            _q("Q2.11", "Find Symmetric Pairs in Array of Pairs", "Digital", "Hash Map", "Medium", "O(n) | O(n)"),
            _q("Q2.12", "Maximum Product Subarray", "Digital", "Kadane Variant", "Medium", "O(n) | O(1)"),
            _q("Q2.13", "Maximum Subarray Sum (Kadane's)", "Digital", "Kadane & Greedy", "Medium", "O(n) | O(1)", linked_slug="maximum-subarray"),
            _q("Q2.14", "Equilibrium / Pivot Index of Array", "Ninja", "Prefix Sum", "Easy", "O(n) | O(1)", linked_slug="find-pivot-index"),
            _q("Q2.15", "Subarray Sum Equals K (with Negatives)", "Digital", "Prefix Sum + Hash", "Medium", "O(n) | O(n)", linked_slug="subarray-sum-equals-k"),
            _q("Q2.16", "Product of Array Except Self", "Digital", "Prefix/Suffix", "Medium", "O(n) | O(1)", linked_slug="product-except-self"),
            _q("Q2.17", "Best Time to Buy & Sell Stock", "Ninja", "Greedy", "Easy", "O(n) | O(1)", linked_slug="best-time-buy-sell-stock"),
            _q("Q2.18", "Sort Array of 0s, 1s, and 2s (Dutch Flag)", "Digital", "Three Pointers", "Medium", "O(n) | O(1)"),
            _q("Q2.19", "Majority Element (> N/2 times, Boyer-Moore)", "Digital", "Boyer-Moore", "Medium", "O(n) | O(1)"),
            _q("Q2.20", "Replace Elements by Their Rank", "Ninja", "Sorting + Map", "Easy", "O(n log n) | O(n)"),
            _q("Q2.21", "Check if Array is Subset of Another", "Ninja", "Hash Set", "Easy", "O(n+m) | O(n)"),
            _q("Q2.22", "Find Leaders in an Array", "Ninja", "Suffix Scan", "Easy", "O(n) | O(1)"),
        ],
    },
    # ---------- CHAPTER 3: Strings ----------
    {
        "chapter_number": 3,
        "title": "Strings",
        "subtitle": "TCS string drills: palindromes, anagrams, cipher shifts, counts, and substring logic.",
        "is_interview_only": False,
        "questions": [
            _q("Q3.1", "Check Palindrome String (Ignore Case/Symbols)", "Ninja", "Two Pointers", "Easy", "O(n) | O(1)", linked_slug="valid-palindrome"),
            _q("Q3.2", "Count Vowels, Consonants, Digits & Spaces", "Ninja", "String Scan", "Easy", "O(n) | O(1)"),
            _q("Q3.3", "Remove Vowels / Spaces / Special Characters", "Ninja", "String Build", "Easy", "O(n) | O(n)"),
            _q("Q3.4", "Toggle Case of Every Character", "Ninja", "ASCII Math", "Easy", "O(n) | O(n)"),
            _q("Q3.5", "Find ASCII Value & Character Frequency", "Ninja", "Hashing", "Easy", "O(n) | O(1)"),
            _q("Q3.6", "Valid Anagram Check", "Ninja", "Frequency Map", "Easy", "O(n) | O(1)", linked_slug="valid-anagram"),
            _q("Q3.7", "First Non-Repeating Character", "Ninja", "Frequency Map", "Easy", "O(n) | O(1)", linked_slug="first-unique-character"),
            _q("Q3.8", "Capitalize First & Last Letter of Each Word", "Ninja", "Parsing", "Easy", "O(n) | O(n)"),
            _q("Q3.9", "Find Largest Word in a String", "Ninja", "Parsing", "Easy", "O(n) | O(1)"),
            _q("Q3.10", "Sum of All Numbers Present in a String", "Ninja", "Parsing", "Easy", "O(n) | O(1)"),
            _q("Q3.11", "Remove All Duplicate Characters", "Ninja", "Hash Set", "Easy", "O(n) | O(n)"),
            _q("Q3.12", "Remove Characters of String 2 from String 1", "Ninja", "Hash Set", "Easy", "O(n+m) | O(m)"),
            _q("Q3.13", "Caesar Cipher (Shift Alpha by K)", "Ninja", "ASCII Math", "Easy", "O(n) | O(n)"),
            _q("Q3.14", "Check if One String is Rotation of Another", "Digital", "String Doubling", "Medium", "O(n) | O(n)"),
            _q("Q3.15", "Longest Common Prefix", "Ninja", "Prefix Scan", "Easy", "O(S) | O(1)"),
            _q("Q3.16", "Reverse Words in a String", "Ninja", "Parsing", "Easy", "O(n) | O(n)"),
            _q("Q3.17", "String Compression (Run-Length Encoding)", "Digital", "Two Pointers", "Medium", "O(n) | O(n)"),
            _q("Q3.18", "Check Isomorphic Strings", "Digital", "Bijection Map", "Medium", "O(n) | O(1)"),
            _q("Q3.19", "Sort Characters in a String by Frequency", "Digital", "Sorting + Map", "Medium", "O(n log k) | O(n)"),
            _q("Q3.20", "Longest Substring Without Repeating Chars", "Digital", "Sliding Window", "Medium", "O(n) | O(k)", linked_slug="longest-unique-substring"),
            _q("Q3.21", "Longest Palindromic Substring Length", "Digital", "Expand Center", "Medium", "O(n^2) | O(1)", linked_slug="longest-palindromic-length"),
            _q("Q3.22", "Wildcard String Match ('*' and '?')", "Prime", "DP / Greedy", "Hard", "O(n*m) | O(n*m)"),
        ],
    },
    # ---------- CHAPTER 4: Hashing, Two Pointers, Sorting & Binary Search ----------
    {
        "chapter_number": 4,
        "title": "Hashing, Two Pointers, Sorting & Binary Search",
        "subtitle": "Level up from brute force O(n²) to clean O(n) / O(log n) Digital & Prime solutions.",
        "is_interview_only": False,
        "questions": [
            _q("Q4.1", "Pair Sum in Sorted Array", "Ninja", "Two Pointers", "Easy", "O(n) | O(1)", linked_slug="pair-sum-sorted"),
            _q("Q4.2", "Container With Most Water", "Digital", "Two Pointers", "Medium", "O(n) | O(1)", linked_slug="container-with-most-water"),
            _q("Q4.3", "Trapping Rain Water", "Prime", "Two Pointers", "Hard", "O(n) | O(1)", linked_slug="trapping-rain-water"),
            _q("Q4.4", "3Sum (Unique Triplets Summing to Zero)", "Digital", "Sort + Two Pointers", "Medium", "O(n^2) | O(1)"),
            _q("Q4.5", "Longest Consecutive Sequence", "Digital", "Hash Set", "Medium", "O(n) | O(n)", linked_slug="longest-consecutive-sequence"),
            _q("Q4.6", "Group Anagrams", "Digital", "Hash Map", "Medium", "O(n*k log k) | O(n*k)"),
            _q("Q4.7", "Binary Search (Iterative)", "Ninja", "Binary Search", "Easy", "O(log n) | O(1)", linked_slug="binary-search"),
            _q("Q4.8", "First & Last Position in Sorted Array", "Digital", "Binary Search", "Medium", "O(log n) | O(1)"),
            _q("Q4.9", "Search in Rotated Sorted Array", "Digital", "Binary Search", "Medium", "O(log n) | O(1)", linked_slug="search-rotated-sorted-array"),
            _q("Q4.10", "Find Peak Element (O(log n))", "Digital", "Binary Search", "Medium", "O(log n) | O(1)"),
            _q("Q4.11", "Merge Sort / Count Inversions", "Prime", "Divide & Conquer", "Hard", "O(n log n) | O(n)"),
            _q("Q4.12", "Koko Eating Bananas (BS on Answer)", "Prime", "Binary Search", "Medium", "O(n log M) | O(1)"),
        ],
    },
    # ---------- CHAPTER 5: 2D Arrays / Matrices ----------
    {
        "chapter_number": 5,
        "title": "2D Arrays / Matrices",
        "subtitle": "Row/column traversals, diagonal sums, rotations, and binary search in sorted matrices.",
        "is_interview_only": False,
        "questions": [
            _q("Q5.1", "Row With Maximum Number of 1s", "Ninja", "Matrix Scan", "Easy", "O(R + C) | O(1)"),
            _q("Q5.2", "Absolute Difference of Diagonal Sums", "Ninja", "Matrix Diagonal", "Easy", "O(n) | O(1)"),
            _q("Q5.3", "Transpose of a Matrix", "Ninja", "Matrix", "Easy", "O(R*C) | O(R*C)"),
            _q("Q5.4", "Rotate Matrix 90° Clockwise In-Place", "Digital", "Matrix Layer", "Medium", "O(n^2) | O(1)"),
            _q("Q5.5", "Spiral Matrix Traversal", "Digital", "Boundaries", "Medium", "O(R*C) | O(1)"),
            _q("Q5.6", "Set Matrix Zeroes (O(1) Space)", "Digital", "In-Place Markers", "Medium", "O(R*C) | O(1)"),
            _q("Q5.7", "Search in Row & Column Sorted Matrix", "Digital", "Staircase Search", "Medium", "O(R+C) | O(1)"),
            _q("Q5.8", "Matrix Multiplication", "Ninja", "Nested Loops", "Easy", "O(n^3) | O(n^2)"),
            _q("Q5.9", "Wave Print / Snake Pattern Matrix", "Ninja", "Matrix Scan", "Easy", "O(R*C) | O(1)"),
            _q("Q5.10", "Flood Fill Algorithm", "Digital", "Grid DFS/BFS", "Easy", "O(R*C) | O(R*C)", linked_slug="flood-fill"),
        ],
    },
    # ---------- CHAPTER 6: Classic TCS NQT Story / Simulation PYQs ----------
    {
        "chapter_number": 6,
        "title": "Classic TCS NQT Story / Simulation PYQs",
        "subtitle": "Real asked TCS NQT word problems (Ninja & Digital). Practice translating story constraints cleanly.",
        "is_interview_only": False,
        "questions": [
            _q(
                "Q6.1", "Vehicles & Wheels (Two-Wheelers & Four-Wheelers)",
                "Ninja", "Linear Equations", "Easy", "O(1) | O(1)",
                "Given total vehicles `V` and total wheels `W` on two lines, compute the number of two-wheelers (`TW`) and four-wheelers (`FW`).\n\n"
                "Print `TW=<x> FW=<y>` if valid (`W` even, `W >= 2*V`, `W <= 4*V`, `V >= 2`, `TW >= 0`, `FW >= 0`), otherwise print `INVALID INPUT`.",
                True,
                [_sc("200\n540", "TW=130 FW=70", "FW=(540-400)/2=70, TW=130"), _sc("10\n15", "INVALID INPUT", "Odd wheels cannot form vehicles.")],
                [_sc("200\n540", "TW=130 FW=70"), _sc("10\n15", "INVALID INPUT"), _sc("100\n200", "TW=100 FW=0"), _sc("10\n50", "INVALID INPUT")],
            ),
            _q(
                "Q6.2", "Cruise Ship — Maximum Guests Present",
                "Ninja", "Prefix Sum", "Easy", "O(T) | O(1)",
                "Line 1: integer `T` (hours). Line 2: `T` integers `E[i]` (guests entering). Line 3: `T` integers `L[i]` (guests leaving).\n\n"
                "Print the **maximum number of guests** present on the cruise at any hour.",
                True,
                [_sc("5\n7 0 5 1 3\n1 2 1 3 4", "8", "Running counts: 6, 4, 8, 6, 5 -> max 8.")],
                [_sc("5\n7 0 5 1 3\n1 2 1 3 4", "8"), _sc("4\n3 5 2 0\n0 2 4 4", "6"), _sc("1\n10\n2", "8")],
            ),
            _q(
                "Q6.3", "Parking Lot — Row With Maximum Full Spaces",
                "Ninja", "Matrix Scan", "Easy", "O(R*C) | O(1)",
                "Line 1: `R C`. Next `R` lines each have `C` binary values (`1`=occupied, `0`=empty).\n\n"
                "Print the **1-based index** of the row with the maximum number of `1`s (first row on ties).",
                True,
                [_sc("3 3\n0 1 0\n1 1 0\n1 1 1", "3", "Row 3 has 3 occupied spaces.")],
                [_sc("3 3\n0 1 0\n1 1 0\n1 1 1", "3"), _sc("2 3\n1 1 0\n1 1 0", "1"), _sc("2 2\n0 0\n0 1", "2")],
            ),
            _q(
                "Q6.4", "Count Elements Greater Than All Prior Elements",
                "Ninja", "Running Max", "Easy", "O(n) | O(1)",
                "Line 1: `N`. Line 2: `N` integers. Count how many elements are strictly greater than every element before them (the first element always counts).",
                True,
                [_sc("5\n7 4 8 2 9", "3", "7, 8, and 9 -> count 3.")],
                [_sc("5\n7 4 8 2 9", "3"), _sc("5\n3 4 5 8 9", "5"), _sc("4\n9 5 4 1", "1")],
            ),
            _q(
                "Q6.5", "Sweet Seventeen (Base-17 to Decimal)",
                "Ninja", "Base Conversion", "Easy", "O(d) | O(1)",
                "Given a base-17 string (digits `0-9` and letters `A-G` / `a-g` representing `10-16`), convert and print its decimal integer value.",
                True,
                [_sc("23GF", "10980", "2*17^3 + 3*17^2 + 16*17 + 15 = 10980"), _sc("1A", "27", "1*17 + 10 = 27")],
                [_sc("23GF", "10980"), _sc("1A", "27"), _sc("0", "0"), _sc("G", "16")],
            ),
            _q(
                "Q6.6", "Chocolate Factory (Empty Packets to End)",
                "Ninja", "Two Pointers", "Easy", "O(n) | O(1)",
                "Line 1: `N`. Line 2: `N` integers (0 = empty packet). Move all `0`s to the end preserving order of non-zeros. Print space-separated.",
                True,
                [_sc("8\n4 5 0 1 9 0 5 0", "4 5 1 9 5 0 0 0")],
                [_sc("8\n4 5 0 1 9 0 5 0", "4 5 1 9 5 0 0 0"), _sc("3\n0 0 1", "1 0 0"), _sc("3\n1 2 3", "1 2 3")],
            ),
            _q("Q6.7", "Balanced Star & Hash ('*' minus '#')", "Ninja", "String Count", "Easy", "O(n) | O(1)"),
            _q("Q6.8", "Airport Risk Severity Sort (0, 1, 2)", "Ninja", "Counting / Dutch Flag", "Easy", "O(n) | O(1)"),
            _q(
                "Q6.9", "Monkeys Left on the Tree",
                "Ninja", "Simulation / Math", "Easy", "O(1) | O(1)",
                "Input 5 integers `n k j m p`: `n` monkeys, each eats `k` bananas OR `j` peanuts; `m` total bananas, `p` total peanuts.\n\n"
                "If leftover bananas (`m % k > 0`) or peanuts (`p % j > 0`) remain, **one** extra monkey climbs down to finish the leftovers.\n\n"
                "Print remaining monkeys on the tree (minimum `0`). If any value `< 0` or `k == 0` or `j == 0`, print `INVALID INPUT`.",
                True,
                [_sc("20 2 3 12 12", "10", "12//2=6 + 12//3=4 = 10 monkeys descend -> 10 left.")],
                [_sc("20 2 3 12 12", "10"), _sc("20 2 3 13 13", "9"), _sc("10 0 2 5 5", "INVALID INPUT"), _sc("5 2 2 20 20", "0")],
            ),
            _q("Q6.10", "Oxygen Level Fit Trainee Selector", "Ninja", "Matrix Avg", "Easy", "O(1) | O(1)"),
            _q("Q6.11", "Washing Machine Fuzzy Time Estimator", "Ninja", "Conditionals", "Easy", "O(1) | O(1)"),
            _q("Q6.12", "Wall Painting Cost Calculator", "Ninja", "Arithmetic", "Easy", "O(n) | O(1)"),
            _q("Q6.13", "Circular Bus Route Fare (Stop-to-Stop)", "Digital", "Circular Array", "Medium", "O(n) | O(1)"),
            _q("Q6.14", "Jar of Candies Inventory Refill", "Ninja", "Conditionals", "Easy", "O(1) | O(1)"),
            _q("Q6.15", "Jack's Sundays Count From Start Day", "Ninja", "Modular Math", "Easy", "O(1) | O(1)"),
            _q("Q6.16", "Curtains Aqua Color Max in Box of Size L", "Ninja", "Chunk Window", "Easy", "O(n) | O(1)"),
            _q("Q6.17", "Supermarket Price = Product of Digits", "Ninja", "Digit Math", "Easy", "O(d) | O(1)"),
            _q("Q6.18", "Prior Round Table Seating Arrangements", "Digital", "Permutations", "Medium", "O(n) | O(1)"),
        ],
    },
    # ---------- CHAPTER 7: Digital & Prime DSA Patterns ----------
    {
        "chapter_number": 7,
        "title": "Digital & Prime DSA Patterns",
        "subtitle": "High-package TCS Digital & Prime questions across Sliding Window, Stack/Intervals, Linked List, DP, Trees, Graphs & Heaps.",
        "is_interview_only": False,
        "questions": [
            _q("Q7.1", "Max Sum Subarray of Size K", "Digital", "Sliding Window", "Easy", "O(n) | O(1)", linked_slug="max-sum-subarray-k"),
            _q("Q7.2", "Minimum Size Subarray Sum", "Digital", "Sliding Window", "Medium", "O(n) | O(1)", linked_slug="min-size-subarray-sum"),
            _q("Q7.3", "Minimum Window Substring", "Prime", "Sliding Window", "Hard", "O(n) | O(k)"),
            _q("Q7.4", "Sliding Window Maximum", "Prime", "Monotonic Deque", "Hard", "O(n) | O(k)"),
            _q("Q7.5", "Fruit Into Baskets (At Most 2 Distinct)", "Digital", "Sliding Window", "Medium", "O(n) | O(1)"),
            _q("Q7.6", "Valid Parentheses", "Ninja", "Stack", "Easy", "O(n) | O(n)", linked_slug="valid-parentheses"),
            _q("Q7.7", "Daily Temperatures", "Digital", "Monotonic Stack", "Medium", "O(n) | O(n)", linked_slug="daily-temperatures"),
            _q("Q7.8", "Largest Rectangle in Histogram", "Prime", "Monotonic Stack", "Hard", "O(n) | O(n)"),
            _q("Q7.9", "Can Attend All Meetings", "Digital", "Intervals", "Easy", "O(n log n) | O(1)", linked_slug="meeting-rooms"),
            _q("Q7.10", "Merge Intervals", "Digital", "Intervals", "Medium", "O(n log n) | O(n)", linked_slug="merge-intervals"),
            _q("Q7.11", "Non-Overlapping Intervals", "Prime", "Greedy Intervals", "Medium", "O(n log n) | O(1)"),
            _q("Q7.12", "Reverse Linked List", "Ninja", "Linked List", "Easy", "O(n) | O(1)", linked_slug="reverse-linked-list"),
            _q("Q7.13", "Remove Nth Node From End", "Digital", "Linked List", "Medium", "O(n) | O(1)", linked_slug="remove-nth-from-end"),
            _q("Q7.14", "Find Duplicate (Floyd's Cycle Detection)", "Prime", "Fast/Slow Pointers", "Medium", "O(n) | O(1)", linked_slug="find-duplicate-number"),
            _q("Q7.15", "LRU Cache Design", "Prime", "HashMap + DLL", "Medium", "O(1) | O(C)"),
            _q("Q7.16", "Climbing Stairs", "Ninja", "1D DP", "Easy", "O(n) | O(1)", linked_slug="climbing-stairs"),
            _q("Q7.17", "House Robber", "Digital", "1D DP", "Medium", "O(n) | O(1)", linked_slug="house-robber"),
            _q("Q7.18", "Coin Change (Min Coins)", "Digital", "1D DP", "Medium", "O(n*amount) | O(amount)", linked_slug="coin-change"),
            _q("Q7.19", "Unique Paths in Grid", "Digital", "2D DP", "Easy", "O(m*n) | O(n)", linked_slug="unique-paths"),
            _q("Q7.20", "Longest Common Subsequence", "Prime", "2D DP", "Medium", "O(m*n) | O(m*n)", linked_slug="longest-common-subsequence"),
            _q("Q7.21", "0/1 Knapsack Problem", "Prime", "2D DP", "Medium", "O(n*W) | O(W)"),
            _q("Q7.22", "Edit Distance", "Prime", "2D DP", "Hard", "O(m*n) | O(n)"),
            _q("Q7.23", "Longest Increasing Subsequence", "Prime", "DP / Binary Search", "Medium", "O(n log n) | O(n)"),
            _q("Q7.24", "Maximum Depth of Binary Tree", "Digital", "Binary Tree DFS", "Easy", "O(n) | O(h)", linked_slug="max-depth-binary-tree"),
            _q("Q7.25", "Validate Binary Search Tree", "Digital", "BST Bounds DFS", "Medium", "O(n) | O(h)", linked_slug="validate-bst"),
            _q("Q7.26", "Lowest Common Ancestor of BST/BT", "Prime", "Tree DFS", "Medium", "O(n) | O(h)"),
            _q("Q7.27", "Kth Largest Element in Array", "Digital", "Min-Heap", "Easy", "O(n log k) | O(k)", linked_slug="kth-largest-element"),
            _q("Q7.28", "Top K Frequent Elements", "Digital", "Heap / Bucket", "Medium", "O(n log k) | O(n)", linked_slug="top-k-frequent"),
            _q("Q7.29", "Number of Islands", "Digital", "Graph Grid DFS", "Medium", "O(R*C) | O(R*C)", linked_slug="number-of-islands"),
            _q("Q7.30", "Course Schedule (Cycle in DAG)", "Prime", "Topological Sort", "Medium", "O(V+E) | O(V+E)"),
            _q("Q7.31", "Single Number & Set Bits (Bitmask)", "Digital", "Bit Manipulation", "Easy", "O(n) | O(1)", linked_slug="single-number"),
        ],
    },
    # ---------- CHAPTER 8: Interview SQL, OOP & CS Flashcards ----------
    {
        "chapter_number": 8,
        "title": "Interview SQL, OOP & CS Flashcards",
        "subtitle": "Click any card to reveal crisp, interview-ready answers asked in TCS TR/MR rounds.",
        "is_interview_only": True,
        "questions": [
            _q("I.1", "Find the 2nd Highest Salary in SQL", "Ninja", "SQL", "Easy", "Query", stdin_mode=False,
               answer="Use `SELECT MAX(salary) FROM emp WHERE salary < (SELECT MAX(salary) FROM emp);` or window function `DENSE_RANK() OVER (ORDER BY salary DESC) = 2` (handles ties cleanly)."),
            _q("I.2", "INNER JOIN vs LEFT JOIN vs RIGHT JOIN", "Ninja", "SQL", "Easy", "Concept", stdin_mode=False,
               answer="`INNER JOIN` returns only matching rows. `LEFT JOIN` returns all left rows + matched right rows (NULL if unmatched). `RIGHT JOIN` mirrors that for the right table."),
            _q("I.3", "WHERE vs HAVING Clause", "Ninja", "SQL", "Easy", "Concept", stdin_mode=False,
               answer="`WHERE` filters individual rows **before** grouping (`GROUP BY`). `HAVING` filters grouped/aggregated results (`SUM`, `COUNT`, `AVG`) **after** grouping."),
            _q("I.4", "DELETE vs TRUNCATE vs DROP", "Ninja", "SQL", "Easy", "Concept", stdin_mode=False,
               answer="`DELETE` (DML) removes rows with optional `WHERE`, fires triggers, can be rolled back. `TRUNCATE` (DDL) wipes all rows fast & resets identity. `DROP` (DDL) deletes the table schema entirely."),
            _q("I.5", "ACID Properties of a Database Transaction", "Digital", "DBMS", "Medium", "Concept", stdin_mode=False,
               answer="**Atomicity** (all or nothing), **Consistency** (valid state invariants preserved), **Isolation** (concurrent transactions don't corrupt each other), **Durability** (committed writes survive crashes)."),
            _q("I.6", "Normalization: 1NF, 2NF, 3NF", "Digital", "DBMS", "Medium", "Concept", stdin_mode=False,
               answer="**1NF:** atomic values, no repeating groups. **2NF:** 1NF + no partial dependency on part of a composite key. **3NF:** 2NF + no transitive dependency (non-key depending on non-key)."),
            _q("I.7", "Four Pillars of OOP", "Ninja", "OOP", "Easy", "Concept", stdin_mode=False,
               answer="**Encapsulation** (bundle data + methods, hide internals), **Abstraction** (expose essentials only), **Inheritance** (reuse via parent-child), **Polymorphism** (same interface, different runtime behavior)."),
            _q("I.8", "Overloading vs Overriding (Compile vs Runtime)", "Ninja", "OOP", "Easy", "Concept", stdin_mode=False,
               answer="**Overloading:** same method name, different parameter list (compile-time polymorphism). **Overriding:** subclass redefines parent method with identical signature (runtime polymorphism via vtable/dynamic dispatch)."),
            _q("I.9", "Abstract Class vs Interface", "Digital", "OOP", "Medium", "Concept", stdin_mode=False,
               answer="Abstract classes share partial implementation + state (constructors, fields); single inheritance in Java/C#. Interfaces define pure contracts enabling multiple inheritance of type."),
            _q("I.10", "Process vs Thread", "Digital", "OS", "Medium", "Concept", stdin_mode=False,
               answer="A **process** has its own isolated memory space (heavyweight context switch). **Threads** live inside a process and share heap/code/open files (lightweight, need mutex/locks for synchronization)."),
            _q("I.11", "Deadlock & Its 4 Coffman Conditions", "Digital", "OS", "Medium", "Concept", stdin_mode=False,
               answer="Occurs when processes wait indefinitely for each other's locks. Requires all 4: **Mutual Exclusion**, **Hold and Wait**, **No Preemption**, and **Circular Wait**. Break any one to prevent deadlock."),
            _q("I.12", "TCP vs UDP", "Ninja", "CN", "Easy", "Concept", stdin_mode=False,
               answer="**TCP:** connection-oriented (3-way handshake), reliable, ordered, congestion control (HTTP, SSH). **UDP:** connectionless, low-overhead, best-effort, fast (video streaming, DNS, gaming)."),
            _q("I.13", "What Happens When You Type a URL in the Browser?", "Digital", "CN / Web", "Medium", "Concept", stdin_mode=False,
               answer="DNS lookup → TCP 3-way handshake → TLS handshake (HTTPS) → HTTP GET request → Server processes & returns HTML/JSON → Browser parses DOM/CSSOM, executes JS, and paints the page."),
            _q("I.14", "HashMap Internal Working & Collision Handling", "Digital", "DSA", "Medium", "Concept", stdin_mode=False,
               answer="Computes `hash(key) % buckets`. Collisions resolved via **Separate Chaining** (linked list / red-black tree in Java 8+) or **Open Addressing**. Resizes/rehashes when load factor > ~0.75."),
            _q("I.15", "Stack Memory vs Heap Memory", "Ninja", "Core CS", "Easy", "Concept", stdin_mode=False,
               answer="**Stack:** LIFO, fast allocation for function call frames & local primitives, auto-freed on return. **Heap:** dynamic objects living beyond a single call frame, managed manually (`free/delete`) or via GC."),
        ],
    },
]

MOCK_SETS_DATA = [
    {
        "code": "MOCK-1",
        "title": "TCS NQT Mock Set 1 — Ninja Sprint",
        "subtitle": "Classic I/O parsing & equation/prefix-sum simulation pair.",
        "role_target": "Ninja",
        "duration_minutes": 75,
        "question_codes": ["Q6.1", "Q6.2"],
        "order_index": 1,
    },
    {
        "code": "MOCK-2",
        "title": "TCS NQT Mock Set 2 — Matrix & Base Logic",
        "subtitle": "Parking Lot row scan + Sweet Seventeen base-17 conversion.",
        "role_target": "Ninja / Digital",
        "duration_minutes": 75,
        "question_codes": ["Q6.3", "Q6.5"],
        "order_index": 2,
    },
    {
        "code": "MOCK-3",
        "title": "TCS NQT Mock Set 3 — Digital & Prime",
        "subtitle": "Story constraint validation + variable sliding window optimization.",
        "role_target": "Digital / Prime",
        "duration_minutes": 90,
        "question_codes": ["Q6.9", "Q7.2"],
        "order_index": 3,
    },
]


def seed_tcs_nqt(db: Session) -> dict[str, int]:
    """Upsert the Complete TCS NQT Question Book idempotently."""
    track = db.query(CompanyTrack).filter(CompanyTrack.slug == "tcs-nqt").first()
    if not track:
        track = CompanyTrack(
            slug="tcs-nqt",
            name="TCS NQT",
            tracks=["Ninja", "Digital", "Prime"],
            description=(
                "Complete TCS National Qualifier Test Question Book (Chapters 0–9): "
                "raw stdin/stdout parsing drills, classic PYQ simulations, Digital/Prime DSA, "
                "SQL/CS interview flashcards, and 3 timed mock sets."
            ),
            total_questions=0,
        )
        db.add(track)
        db.flush()
    else:
        track.name = "TCS NQT"
        track.tracks = ["Ninja", "Digital", "Prime"]

    created_chapters = 0
    created_questions = 0
    total_q = 0

    for ch_data in CHAPTERS_DATA:
        chapter = (
            db.query(CompanyChapter)
            .filter(
                CompanyChapter.company_track_id == track.id,
                CompanyChapter.chapter_number == ch_data["chapter_number"],
            )
            .first()
        )
        if not chapter:
            chapter = CompanyChapter(
                company_track_id=track.id,
                chapter_number=ch_data["chapter_number"],
                title=ch_data["title"],
                subtitle=ch_data["subtitle"],
                is_interview_only=ch_data["is_interview_only"],
            )
            db.add(chapter)
            db.flush()
            created_chapters += 1
        else:
            chapter.title = ch_data["title"]
            chapter.subtitle = ch_data["subtitle"]
            chapter.is_interview_only = ch_data["is_interview_only"]

        for q_data in ch_data["questions"]:
            total_q += 1
            existing = (
                db.query(CompanyQuestion)
                .filter(CompanyQuestion.chapter_id == chapter.id, CompanyQuestion.code == q_data["code"])
                .first()
            )
            if not existing:
                db.add(CompanyQuestion(chapter_id=chapter.id, **q_data))
                created_questions += 1
            else:
                for key, val in q_data.items():
                    setattr(existing, key, val)

    # Seed Chapter 9 placeholder metadata (linked to Mock Sets)
    ch9 = (
        db.query(CompanyChapter)
        .filter(CompanyChapter.company_track_id == track.id, CompanyChapter.chapter_number == 9)
        .first()
    )
    if not ch9:
        ch9 = CompanyChapter(
            company_track_id=track.id,
            chapter_number=9,
            title="Timed TCS NQT Mock Sets",
            subtitle="3 full placement-style mock rounds (75–90 min) linked directly to their exact questions.",
            is_interview_only=False,
        )
        db.add(ch9)
        db.flush()
        created_chapters += 1

    created_mocks = 0
    for m_data in MOCK_SETS_DATA:
        mock = (
            db.query(CompanyMockSet)
            .filter(CompanyMockSet.company_track_id == track.id, CompanyMockSet.code == m_data["code"])
            .first()
        )
        if not mock:
            db.add(CompanyMockSet(company_track_id=track.id, **m_data))
            created_mocks += 1
        else:
            for key, val in m_data.items():
                setattr(mock, key, val)

    track.total_questions = total_q
    db.commit()
    return {
        "track": track.slug,
        "created_chapters": created_chapters,
        "created_questions": created_questions,
        "created_mocks": created_mocks,
        "total_questions": total_q,
        "total_chapters": db.query(CompanyChapter).filter(CompanyChapter.company_track_id == track.id).count(),
        "total_mocks": db.query(CompanyMockSet).filter(CompanyMockSet.company_track_id == track.id).count(),
    }


def main() -> None:
    init_db()
    with SessionLocal() as db:
        summary = seed_tcs_nqt(db)
    print(f"TCS NQT seed complete: {summary}")


if __name__ == "__main__":
    main()
