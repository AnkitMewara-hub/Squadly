"""Extended DSA seed catalog covering extra Array patterns and core data types.

Merged idempotently by `backend/app/seed_dsa.py`:
- Extra Array patterns: Binary Search, Kadane & Greedy, Intervals & Sorting
- Extra DP problems: Coin Change (1D DP), Unique Paths & LCS (2D DP)
- Core data-type topics:
  - Strings & Hashing (Hash Map & Set, String Two Pointers)
  - Stack & Queue (Stack & Monotonic Stack)
  - Linked Lists (Fast, Slow & Reversal)
  - Trees & Heaps (Binary Tree & BST, Heaps & Top-K)
  - Graphs & Matrices (Grid BFS & DFS)
  - Bit Manipulation & Math (XOR & Bitmasks)
"""

EXTRA_ARRAY_PATTERNS = [
    {
        "name": "Binary Search",
        "slug": "binary-search-arrays",
        "description": "Cut monotonic search spaces in half each step for O(log n) lookups on sorted or rotated arrays.",
        "order_index": 4,
        "problems": [
            {
                "title": "Binary Search",
                "slug": "binary-search",
                "level": 1,
                "difficulty": "Easy",
                "function_name": "solve",
                "statement": (
                    "Given a sorted ascending array of unique integers `nums` and an integer `target`, "
                    "return the **0-based index** of `target` if it exists, otherwise return `-1`.\n\n"
                    "You must write an algorithm with **O(log n)** runtime complexity."
                ),
                "constraints": "1 <= len(nums) <= 10^4\n-10^4 <= nums[i], target <= 10^4\nAll integers in nums are unique",
                "optimal_complexity": "Time: O(log n) | Space: O(1)",
                "hints": [
                    "Maintain closed bounds `lo = 0` and `hi = len(nums) - 1`.",
                    "Compute `mid = lo + (hi - lo) // 2` and discard the half that cannot hold `target`.",
                    "Loop while `lo <= hi` so single-element ranges are checked.",
                ],
                "sample_cases": [
                    {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 9}, "output": 4, "explanation": "9 exists at index 4."},
                    {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 2}, "output": -1, "explanation": "2 does not exist in nums."},
                ],
                "test_cases": [
                    {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 9}, "output": 4},
                    {"input": {"nums": [-1, 0, 3, 5, 9, 12], "target": 2}, "output": -1},
                    {"input": {"nums": [5], "target": 5}, "output": 0},
                    {"input": {"nums": [5], "target": -5}, "output": -1},
                    {"input": {"nums": [1, 3, 5, 7, 9], "target": 1}, "output": 0},
                ],
                "starter_code": {
                    "Python": "def solve(nums, target):\n    lo, hi = 0, len(nums) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        # TODO: compare nums[mid] with target\n        pass\n    return -1\n",
                    "C++": "#include <vector>\nusing namespace std;\n\nint solve(vector<int>& nums, int target) {\n    int lo = 0, hi = (int)nums.size() - 1;\n    while (lo <= hi) {\n        int mid = lo + (hi - lo) / 2;\n        // TODO\n    }\n    return -1;\n}\n",
                    "Java": "class Solution {\n    public int solve(int[] nums, int target) {\n        int lo = 0, hi = nums.length - 1;\n        while (lo <= hi) {\n            int mid = lo + (hi - lo) / 2;\n            // TODO\n        }\n        return -1;\n    }\n}\n",
                },
            },
            {
                "title": "Search in Rotated Sorted Array",
                "slug": "search-rotated-sorted-array",
                "level": 2,
                "difficulty": "Medium",
                "function_name": "solve",
                "statement": (
                    "An ascending integer array with **distinct** values was rotated at an unknown pivot index. "
                    "Given the rotated array `nums` and a `target`, return the **0-based index** of `target`, or `-1` if absent.\n\n"
                    "Solve in **O(log n)** time."
                ),
                "constraints": "1 <= len(nums) <= 5000\nAll values of nums are unique\nnums is possibly rotated",
                "optimal_complexity": "Time: O(log n) | Space: O(1)",
                "hints": [
                    "At every `mid`, at least one half (`[lo..mid]` or `[mid..hi]`) is guaranteed to be strictly sorted.",
                    "Check `nums[lo] <= nums[mid]` to identify which half is sorted.",
                    "Verify whether `target` falls inside that sorted half's endpoints before discarding the other side.",
                ],
                "sample_cases": [
                    {"input": {"nums": [4, 5, 6, 7, 0, 1, 2], "target": 0}, "output": 4, "explanation": "0 is located at index 4."},
                    {"input": {"nums": [4, 5, 6, 7, 0, 1, 2], "target": 3}, "output": -1, "explanation": "3 is not in the array."},
                ],
                "test_cases": [
                    {"input": {"nums": [4, 5, 6, 7, 0, 1, 2], "target": 0}, "output": 4},
                    {"input": {"nums": [4, 5, 6, 7, 0, 1, 2], "target": 3}, "output": -1},
                    {"input": {"nums": [1], "target": 0}, "output": -1},
                    {"input": {"nums": [3, 1], "target": 1}, "output": 1},
                    {"input": {"nums": [5, 1, 2, 3, 4], "target": 5}, "output": 0},
                ],
                "starter_code": {
                    "Python": "def solve(nums, target):\n    lo, hi = 0, len(nums) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        # TODO: check which half is sorted and narrow bounds\n        pass\n    return -1\n",
                    "C++": "#include <vector>\nusing namespace std;\n\nint solve(vector<int>& nums, int target) {\n    int lo = 0, hi = (int)nums.size() - 1;\n    // TODO\n    return -1;\n}\n",
                    "Java": "class Solution {\n    public int solve(int[] nums, int target) {\n        int lo = 0, hi = nums.length - 1;\n        // TODO\n        return -1;\n    }\n}\n",
                },
            },
        ],
    },
    {
        "name": "Kadane & Greedy",
        "slug": "kadane-greedy",
        "description": "Track running local optima across arrays to solve maximum subarray and single-pass profit problems in O(n).",
        "order_index": 5,
        "problems": [
            {
                "title": "Best Time to Buy and Sell Stock",
                "slug": "best-time-buy-sell-stock",
                "level": 1,
                "difficulty": "Easy",
                "function_name": "solve",
                "statement": (
                    "Given an array `prices` where `prices[i]` is the price of a stock on day `i`, "
                    "maximize your profit by choosing **one day to buy** and a **later day to sell**.\n\n"
                    "Return the maximum profit possible, or `0` if no profit can be achieved."
                ),
                "constraints": "1 <= len(prices) <= 10^5\n0 <= prices[i] <= 10^4",
                "optimal_complexity": "Time: O(n) | Space: O(1)",
                "hints": [
                    "Track the lowest price seen so far (`min_price`).",
                    "At each day, compute candidate profit `price - min_price` and update `best`.",
                ],
                "sample_cases": [
                    {"input": {"prices": [7, 1, 5, 3, 6, 4]}, "output": 5, "explanation": "Buy at 1, sell at 6 -> profit 5."},
                    {"input": {"prices": [7, 6, 4, 3, 1]}, "output": 0, "explanation": "Prices only fall, so max profit is 0."},
                ],
                "test_cases": [
                    {"input": {"prices": [7, 1, 5, 3, 6, 4]}, "output": 5},
                    {"input": {"prices": [7, 6, 4, 3, 1]}, "output": 0},
                    {"input": {"prices": [2, 4, 1]}, "output": 2},
                    {"input": {"prices": [5]}, "output": 0},
                    {"input": {"prices": [1, 10]}, "output": 9},
                ],
                "starter_code": {
                    "Python": "def solve(prices):\n    min_price = float('inf')\n    best = 0\n    for p in prices:\n        # TODO: update min_price and best profit\n        pass\n    return best\n",
                    "C++": "#include <vector>\n#include <climits>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& prices) {\n    int min_p = INT_MAX, best = 0;\n    // TODO\n    return best;\n}\n",
                    "Java": "class Solution {\n    public int solve(int[] prices) {\n        int minP = Integer.MAX_VALUE, best = 0;\n        // TODO\n        return best;\n    }\n}\n",
                },
            },
            {
                "title": "Maximum Subarray (Kadane's)",
                "slug": "maximum-subarray",
                "level": 2,
                "difficulty": "Medium",
                "function_name": "solve",
                "statement": (
                    "Given an integer array `nums` (which may contain negative values), find the contiguous "
                    "subarray with the **largest sum** and return that sum."
                ),
                "constraints": "1 <= len(nums) <= 10^5\n-10^4 <= nums[i] <= 10^4",
                "optimal_complexity": "Time: O(n) | Space: O(1)",
                "hints": [
                    "At index `i`, either extend the previous subarray (`cur + nums[i]`) or start fresh at `nums[i]`.",
                    "Initialize both `cur` and `best` to `nums[0]` so all-negative arrays work correctly!",
                ],
                "sample_cases": [
                    {"input": {"nums": [-2, 1, -3, 4, -1, 2, 1, -5, 4]}, "output": 6, "explanation": "[4, -1, 2, 1] has sum 6."},
                    {"input": {"nums": [-3, -1, -2]}, "output": -1, "explanation": "Single element [-1] is the largest."},
                ],
                "test_cases": [
                    {"input": {"nums": [-2, 1, -3, 4, -1, 2, 1, -5, 4]}, "output": 6},
                    {"input": {"nums": [1]}, "output": 1},
                    {"input": {"nums": [-3, -1, -2]}, "output": -1},
                    {"input": {"nums": [5, 4, -1, 7, 8]}, "output": 23},
                ],
                "starter_code": {
                    "Python": "def solve(nums):\n    cur = best = nums[0]\n    for val in nums[1:]:\n        # TODO: extend or restart subarray\n        pass\n    return best\n",
                    "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    int cur = nums[0], best = nums[0];\n    // TODO\n    return best;\n}\n",
                    "Java": "class Solution {\n    public int solve(int[] nums) {\n        int cur = nums[0], best = nums[0];\n        // TODO\n        return best;\n    }\n}\n",
                },
            },
        ],
    },
    {
        "name": "Intervals & Sorting",
        "slug": "intervals-sorting",
        "description": "Sort ranges by start time to detect overlaps, merge intervals, and schedule events cleanly.",
        "order_index": 6,
        "problems": [
            {
                "title": "Can Attend All Meetings",
                "slug": "meeting-rooms",
                "level": 1,
                "difficulty": "Easy",
                "function_name": "solve",
                "statement": (
                    "Given an array of meeting time intervals `intervals` where `intervals[i] = [start, end]`, "
                    "determine if a person could attend **all** meetings without any overlap.\n\n"
                    "Back-to-back meetings like `[1, 2]` and `[2, 3]` are **allowed**."
                ),
                "constraints": "0 <= len(intervals) <= 10^4\n0 <= start < end <= 10^6",
                "optimal_complexity": "Time: O(n log n) | Space: O(1) / O(n)",
                "hints": [
                    "Sort intervals by start time.",
                    "Compare each interval's `start` with the previous interval's `end`.",
                ],
                "sample_cases": [
                    {"input": {"intervals": [[0, 30], [5, 10], [15, 20]]}, "output": False, "explanation": "[0, 30] overlaps [5, 10]."},
                    {"input": {"intervals": [[7, 10], [2, 4]]}, "output": True, "explanation": "After sorting, [2, 4] ends before [7, 10] starts."},
                ],
                "test_cases": [
                    {"input": {"intervals": [[0, 30], [5, 10], [15, 20]]}, "output": False},
                    {"input": {"intervals": [[7, 10], [2, 4]]}, "output": True},
                    {"input": {"intervals": [[1, 2], [2, 3], [3, 4]]}, "output": True},
                    {"input": {"intervals": []}, "output": True},
                ],
                "starter_code": {
                    "Python": "def solve(intervals):\n    intervals = sorted(intervals, key=lambda x: x[0])\n    for i in range(1, len(intervals)):\n        # TODO: check overlap\n        pass\n    return True\n",
                    "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nbool solve(vector<vector<int>>& intervals) {\n    sort(intervals.begin(), intervals.end());\n    // TODO\n    return true;\n}\n",
                    "Java": "import java.util.*;\n\nclass Solution {\n    public boolean solve(int[][] intervals) {\n        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));\n        // TODO\n        return true;\n    }\n}\n",
                },
            },
            {
                "title": "Merge Intervals",
                "slug": "merge-intervals",
                "level": 2,
                "difficulty": "Medium",
                "function_name": "solve",
                "statement": (
                    "Given an array of intervals `intervals` where `intervals[i] = [start, end]`, "
                    "merge all overlapping intervals and return the resulting sorted array of non-overlapping intervals."
                ),
                "constraints": "1 <= len(intervals) <= 10^4\n0 <= start <= end <= 10^4",
                "optimal_complexity": "Time: O(n log n) | Space: O(n)",
                "hints": [
                    "Sort by start time first.",
                    "If `start <= merged[-1][1]`, extend `merged[-1][1] = max(merged[-1][1], end)`.",
                    "Otherwise append `[start, end]` as a new interval.",
                ],
                "sample_cases": [
                    {"input": {"intervals": [[1, 3], [2, 6], [8, 10], [15, 18]]}, "output": [[1, 6], [8, 10], [15, 18]], "explanation": "[1, 3] and [2, 6] merge into [1, 6]."},
                    {"input": {"intervals": [[1, 4], [4, 5]]}, "output": [[1, 5]], "explanation": "Touching intervals merge into [1, 5]."},
                ],
                "test_cases": [
                    {"input": {"intervals": [[1, 3], [2, 6], [8, 10], [15, 18]]}, "output": [[1, 6], [8, 10], [15, 18]]},
                    {"input": {"intervals": [[1, 4], [4, 5]]}, "output": [[1, 5]]},
                    {"input": {"intervals": [[1, 4], [2, 3]]}, "output": [[1, 4]]},
                    {"input": {"intervals": [[5, 7], [1, 2]]}, "output": [[1, 2], [5, 7]]},
                ],
                "starter_code": {
                    "Python": "def solve(intervals):\n    intervals = sorted(intervals, key=lambda x: x[0])\n    merged = []\n    for start, end in intervals:\n        # TODO: merge with last or append\n        pass\n    return merged\n",
                    "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nvector<vector<int>> solve(vector<vector<int>>& intervals) {\n    sort(intervals.begin(), intervals.end());\n    vector<vector<int>> merged;\n    // TODO\n    return merged;\n}\n",
                    "Java": "import java.util.*;\n\nclass Solution {\n    public int[][] solve(int[][] intervals) {\n        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));\n        // TODO\n        return new int[][]{};\n    }\n}\n",
                },
            },
        ],
    },
]

EXTRA_DP_1D_PROBLEMS = [
    {
        "title": "Coin Change",
        "slug": "coin-change",
        "level": 3,
        "difficulty": "Medium",
        "function_name": "solve",
        "statement": (
            "Given coin denominations `coins` and a total `amount`, return the **fewest number of coins** "
            "needed to make up that amount. Return `-1` if the amount cannot be formed."
        ),
        "constraints": "1 <= len(coins) <= 12\n0 <= amount <= 10^4",
        "optimal_complexity": "Time: O(amount * len(coins)) | Space: O(amount)",
        "hints": [
            "Greedy (picking the largest coin first) fails on `[1, 3, 4]` with `amount = 6`!",
            "Build `dp[a]` = minimum coins to reach amount `a`, initialized to `amount + 1` with `dp[0] = 0`.",
        ],
        "sample_cases": [
            {"input": {"coins": [1, 2, 5], "amount": 11}, "output": 3, "explanation": "5 + 5 + 1 = 11 uses 3 coins."},
            {"input": {"coins": [2], "amount": 3}, "output": -1, "explanation": "Cannot form 3 with only coin 2."},
        ],
        "test_cases": [
            {"input": {"coins": [1, 2, 5], "amount": 11}, "output": 3},
            {"input": {"coins": [2], "amount": 3}, "output": -1},
            {"input": {"coins": [1], "amount": 0}, "output": 0},
            {"input": {"coins": [1, 3, 4], "amount": 6}, "output": 2},
        ],
        "starter_code": {
            "Python": "def solve(coins, amount):\n    dp = [amount + 1] * (amount + 1)\n    dp[0] = 0\n    for a in range(1, amount + 1):\n        # TODO: try each coin <= a\n        pass\n    return -1 if dp[amount] > amount else dp[amount]\n",
            "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& coins, int amount) {\n    vector<int> dp(amount + 1, amount + 1);\n    dp[0] = 0;\n    // TODO\n    return dp[amount] > amount ? -1 : dp[amount];\n}\n",
            "Java": "import java.util.Arrays;\n\nclass Solution {\n    public int solve(int[] coins, int amount) {\n        int[] dp = new int[amount + 1];\n        Arrays.fill(dp, amount + 1);\n        dp[0] = 0;\n        // TODO\n        return dp[amount] > amount ? -1 : dp[amount];\n    }\n}\n",
        },
    },
]

EXTRA_DP_2D_PATTERN = {
    "name": "2D Grid & String DP",
    "slug": "2d-dp",
    "description": "Solve multi-dimensional path counting and string alignment problems with dynamic programming tables.",
    "order_index": 2,
    "problems": [
        {
            "title": "Unique Paths",
            "slug": "unique-paths",
            "level": 1,
            "difficulty": "Easy",
            "function_name": "solve",
            "statement": (
                "A robot starts at the top-left corner of an `m x n` grid and can only move **right** or **down**. "
                "Return the number of unique paths to reach the bottom-right corner."
            ),
            "constraints": "1 <= m, n <= 100",
            "optimal_complexity": "Time: O(m * n) | Space: O(n)",
            "hints": [
                "Each cell is reachable only from the cell above it or to its left.",
                "With a 1D row initialized to `1`s, update `row[c] += row[c - 1]` for each remaining row.",
            ],
            "sample_cases": [
                {"input": {"m": 3, "n": 7}, "output": 28, "explanation": "28 distinct right/down paths."},
                {"input": {"m": 3, "n": 2}, "output": 3, "explanation": "RDD, DRD, and DDR -> 3 paths."},
            ],
            "test_cases": [
                {"input": {"m": 3, "n": 7}, "output": 28},
                {"input": {"m": 3, "n": 2}, "output": 3},
                {"input": {"m": 1, "n": 1}, "output": 1},
                {"input": {"m": 4, "n": 4}, "output": 20},
            ],
            "starter_code": {
                "Python": "def solve(m, n):\n    row = [1] * n\n    for _ in range(1, m):\n        for c in range(1, n):\n            # TODO: accumulate paths from left and top\n            pass\n    return row[-1]\n",
                "C++": "#include <vector>\nusing namespace std;\n\nint solve(int m, int n) {\n    vector<int> row(n, 1);\n    // TODO\n    return row[n - 1];\n}\n",
                "Java": "import java.util.Arrays;\n\nclass Solution {\n    public int solve(int m, int n) {\n        int[] row = new int[n];\n        Arrays.fill(row, 1);\n        // TODO\n        return row[n - 1];\n    }\n}\n",
            },
        },
        {
            "title": "Longest Common Subsequence",
            "slug": "longest-common-subsequence",
            "level": 2,
            "difficulty": "Medium",
            "function_name": "solve",
            "statement": (
                "Given two strings `text1` and `text2`, return the length of their **longest common subsequence**. "
                "A subsequence preserves relative order without needing to be contiguous."
            ),
            "constraints": "1 <= len(text1), len(text2) <= 1000\nLowercase English letters only",
            "optimal_complexity": "Time: O(m * n) | Space: O(m * n)",
            "hints": [
                "If `text1[i] == text2[j]`, then `dp[i+1][j+1] = 1 + dp[i][j]`.",
                "Otherwise take `max(dp[i][j+1], dp[i+1][j])`.",
            ],
            "sample_cases": [
                {"input": {"text1": "abcde", "text2": "ace"}, "output": 3, "explanation": "'ace' has length 3."},
                {"input": {"text1": "abc", "text2": "def"}, "output": 0, "explanation": "No common characters."},
            ],
            "test_cases": [
                {"input": {"text1": "abcde", "text2": "ace"}, "output": 3},
                {"input": {"text1": "abc", "text2": "abc"}, "output": 3},
                {"input": {"text1": "abc", "text2": "def"}, "output": 0},
                {"input": {"text1": "bsbininm", "text2": "jmjkbkjkv"}, "output": 1},
            ],
            "starter_code": {
                "Python": "def solve(text1, text2):\n    m, n = len(text1), len(text2)\n    dp = [[0] * (n + 1) for _ in range(m + 1)]\n    # TODO: fill DP table\n    return dp[m][n]\n",
                "C++": "#include <string>\n#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(string text1, string text2) {\n    int m = text1.size(), n = text2.size();\n    vector<vector<int>> dp(m + 1, vector<int>(n + 1, 0));\n    // TODO\n    return dp[m][n];\n}\n",
                "Java": "class Solution {\n    public int solve(String text1, String text2) {\n        int m = text1.length(), n = text2.length();\n        int[][] dp = new int[m + 1][n + 1];\n        // TODO\n        return dp[m][n];\n    }\n}\n",
            },
        },
    ],
}

EXTRA_TOPICS = [
    {
        "name": "Strings & Hashing",
        "slug": "strings-hashing",
        "description": "Leverage hash maps, hash sets, and string pointers for O(1) lookups, frequency counting, and palindrome checks.",
        "order_index": 2,
        "patterns": [
            {
                "name": "Hash Map & Set",
                "slug": "hashing-frequency",
                "description": "Trade O(n) space for O(1) lookups to detect duplicates, anagrams, and consecutive sequences.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Valid Anagram",
                        "slug": "valid-anagram",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": "Given two strings `s` and `t`, return `True` if `t` is an **anagram** of `s`, and `False` otherwise.",
                        "constraints": "1 <= len(s), len(t) <= 5 * 10^4\nLowercase English letters",
                        "optimal_complexity": "Time: O(n) | Space: O(1) / O(k)",
                        "hints": [
                            "Quick exit if `len(s) != len(t)`.",
                            "Count character frequencies for `s` and subtract counts for `t`.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "anagram", "t": "nagaram"}, "output": True, "explanation": "Both have identical character counts."},
                            {"input": {"s": "rat", "t": "car"}, "output": False, "explanation": "Different letters."},
                        ],
                        "test_cases": [
                            {"input": {"s": "anagram", "t": "nagaram"}, "output": True},
                            {"input": {"s": "rat", "t": "car"}, "output": False},
                            {"input": {"s": "a", "t": "ab"}, "output": False},
                            {"input": {"s": "listen", "t": "silent"}, "output": True},
                        ],
                        "starter_code": {
                            "Python": "def solve(s, t):\n    if len(s) != len(t):\n        return False\n    # TODO: compare frequency counts\n    return False\n",
                            "C++": "#include <string>\n#include <unordered_map>\nusing namespace std;\n\nbool solve(string s, string t) {\n    if (s.size() != t.size()) return false;\n    // TODO\n    return false;\n}\n",
                            "Java": "class Solution {\n    public boolean solve(String s, String t) {\n        if (s.length() != t.length()) return false;\n        // TODO\n        return false;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "First Unique Character",
                        "slug": "first-unique-character",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a string `s`, return the **0-based index** of the first non-repeating character. "
                            "If every character repeats, return `-1`."
                        ),
                        "constraints": "1 <= len(s) <= 10^5\nLowercase English letters",
                        "optimal_complexity": "Time: O(n) | Space: O(1) / O(k)",
                        "hints": [
                            "Pass 1: build a frequency map of characters.",
                            "Pass 2: return the first index `i` where `freq[s[i]] == 1`.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "leetcode"}, "output": 0, "explanation": "'l' appears only once at index 0."},
                            {"input": {"s": "aabb"}, "output": -1, "explanation": "No unique character exists."},
                        ],
                        "test_cases": [
                            {"input": {"s": "leetcode"}, "output": 0},
                            {"input": {"s": "loveleetcode"}, "output": 2},
                            {"input": {"s": "aabb"}, "output": -1},
                            {"input": {"s": "z"}, "output": 0},
                        ],
                        "starter_code": {
                            "Python": "def solve(s):\n    counts = {}\n    # TODO: count frequencies and find first index with count 1\n    return -1\n",
                            "C++": "#include <string>\nusing namespace std;\n\nint solve(string s) {\n    // TODO\n    return -1;\n}\n",
                            "Java": "class Solution {\n    public int solve(String s) {\n        // TODO\n        return -1;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Longest Consecutive Sequence",
                        "slug": "longest-consecutive-sequence",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an unsorted array of integers `nums`, return the length of the longest "
                            "consecutive elements sequence.\n\n"
                            "You must solve it in **O(n)** time."
                        ),
                        "constraints": "0 <= len(nums) <= 10^5\n-10^9 <= nums[i] <= 10^9",
                        "optimal_complexity": "Time: O(n) | Space: O(n)",
                        "hints": [
                            "Put all elements into a `set`.",
                            "Only begin counting a streak at `x` when `x - 1` is **not** in the set — guaranteeing each number is visited at most twice!",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [100, 4, 200, 1, 3, 2]}, "output": 4, "explanation": "Sequence [1, 2, 3, 4] has length 4."},
                            {"input": {"nums": []}, "output": 0, "explanation": "Empty array -> length 0."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [100, 4, 200, 1, 3, 2]}, "output": 4},
                            {"input": {"nums": [0, 3, 7, 2, 5, 8, 4, 6, 0, 1]}, "output": 9},
                            {"input": {"nums": []}, "output": 0},
                            {"input": {"nums": [1, 2, 0, 1]}, "output": 3},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    seen = set(nums)\n    best = 0\n    for x in seen:\n        if x - 1 not in seen:\n            # TODO: count streak starting at x\n            pass\n    return best\n",
                            "C++": "#include <vector>\n#include <unordered_set>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    unordered_set<int> seen(nums.begin(), nums.end());\n    int best = 0;\n    // TODO\n    return best;\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int solve(int[] nums) {\n        Set<Integer> seen = new HashSet<>();\n        for (int x : nums) seen.add(x);\n        int best = 0;\n        // TODO\n        return best;\n    }\n}\n",
                        },
                    },
                ],
            },
            {
                "name": "String Two Pointers",
                "slug": "string-two-pointers",
                "description": "Scan strings from both ends or expand around centers to solve palindrome and parsing challenges.",
                "order_index": 2,
                "problems": [
                    {
                        "title": "Valid Palindrome",
                        "slug": "valid-palindrome",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a string `s`, return `True` if it is a palindrome after converting uppercase "
                            "letters to lowercase and ignoring all non-alphanumeric characters."
                        ),
                        "constraints": "1 <= len(s) <= 2 * 10^5\nPrintable ASCII characters",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Use `left` and `right` pointers skipping non-alphanumeric characters (`ch.isalnum()`).",
                            "Compare `s[left].lower() == s[right].lower()`.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "A man, a plan, a canal: Panama"}, "output": True, "explanation": "'amanaplanacanalpanama' is a palindrome."},
                            {"input": {"s": "race a car"}, "output": False, "explanation": "'raceacar' is not a palindrome."},
                        ],
                        "test_cases": [
                            {"input": {"s": "A man, a plan, a canal: Panama"}, "output": True},
                            {"input": {"s": "race a car"}, "output": False},
                            {"input": {"s": " "}, "output": True},
                            {"input": {"s": "0P"}, "output": False},
                        ],
                        "starter_code": {
                            "Python": "def solve(s):\n    left, right = 0, len(s) - 1\n    while left < right:\n        # TODO: skip non-alphanumeric and compare lowercase\n        pass\n    return True\n",
                            "C++": "#include <string>\n#include <cctype>\nusing namespace std;\n\nbool solve(string s) {\n    int left = 0, right = (int)s.size() - 1;\n    // TODO\n    return true;\n}\n",
                            "Java": "class Solution {\n    public boolean solve(String s) {\n        int left = 0, right = s.length() - 1;\n        // TODO\n        return true;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Longest Palindromic Substring Length",
                        "slug": "longest-palindromic-length",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given a string `s`, return the **length** of the longest contiguous palindromic substring inside `s`."
                        ),
                        "constraints": "1 <= len(s) <= 1000\nDigits and English letters",
                        "optimal_complexity": "Time: O(n^2) | Space: O(1)",
                        "hints": [
                            "Expand around every odd center `(i, i)` and even center `(i, i + 1)`.",
                            "While `l >= 0 and r < len(s) and s[l] == s[r]`, decrement `l` and increment `r`.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "babad"}, "output": 3, "explanation": "'bab' and 'aba' both have length 3."},
                            {"input": {"s": "cbbd"}, "output": 2, "explanation": "'bb' has length 2."},
                        ],
                        "test_cases": [
                            {"input": {"s": "babad"}, "output": 3},
                            {"input": {"s": "cbbd"}, "output": 2},
                            {"input": {"s": "a"}, "output": 1},
                            {"input": {"s": "racecarxyz"}, "output": 7},
                        ],
                        "starter_code": {
                            "Python": "def solve(s):\n    def expand(l, r):\n        while l >= 0 and r < len(s) and s[l] == s[r]:\n            l -= 1\n            r += 1\n        return r - l - 1\n    best = 0\n    # TODO: try odd and even centers\n    return best\n",
                            "C++": "#include <string>\n#include <algorithm>\nusing namespace std;\n\nint solve(string s) {\n    // TODO\n    return 0;\n}\n",
                            "Java": "class Solution {\n    public int solve(String s) {\n        // TODO\n        return 0;\n    }\n}\n",
                        },
                    },
                ],
            },
        ],
    },
    {
        "name": "Stack & Queue",
        "slug": "stack-queue",
        "description": "Use LIFO/FIFO order and monotonic stacks for bracket matching, undo flows, and next-greater-element problems.",
        "order_index": 3,
        "patterns": [
            {
                "name": "Stack & Monotonic Stack",
                "slug": "stack-monotonic",
                "description": "Maintain nested states or a strictly increasing/decreasing stack to resolve queries in amortized O(n).",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Valid Parentheses",
                        "slug": "valid-parentheses",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a string `s` containing only `'('`, `')'`, `'{'`, `'}'`, `'['`, and `']'`, "
                            "return `True` if every bracket is properly opened and closed in valid nested order."
                        ),
                        "constraints": "1 <= len(s) <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(n)",
                        "hints": [
                            "Push opening brackets onto a stack.",
                            "For a closing bracket, check the stack is non-empty and its top matches via a dictionary.",
                            "At the end, the stack must be empty.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "()[]{}"}, "output": True, "explanation": "Every bracket closes cleanly."},
                            {"input": {"s": "(]"}, "output": False, "explanation": "Mismatched closing bracket."},
                        ],
                        "test_cases": [
                            {"input": {"s": "()[]{}"}, "output": True},
                            {"input": {"s": "(]"}, "output": False},
                            {"input": {"s": "{[()]}"}, "output": True},
                            {"input": {"s": "((("}, "output": False},
                            {"input": {"s": ")"}, "output": False},
                        ],
                        "starter_code": {
                            "Python": "def solve(s):\n    pairs = {')': '(', ']': '[', '}': '{'}\n    stack = []\n    for ch in s:\n        # TODO: push openings, match closings\n        pass\n    return len(stack) == 0\n",
                            "C++": "#include <string>\n#include <stack>\nusing namespace std;\n\nbool solve(string s) {\n    stack<char> st;\n    // TODO\n    return st.empty();\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public boolean solve(String s) {\n        Deque<Character> st = new ArrayDeque<>();\n        // TODO\n        return st.isEmpty();\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Daily Temperatures",
                        "slug": "daily-temperatures",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an array `temperatures`, return an array `answer` such that `answer[i]` is the number "
                            "of days you have to wait after day `i` to get a **warmer** temperature. "
                            "If no future day is warmer, keep `answer[i] = 0`."
                        ),
                        "constraints": "1 <= len(temperatures) <= 10^5\n30 <= temperatures[i] <= 100",
                        "optimal_complexity": "Time: O(n) | Space: O(n)",
                        "hints": [
                            "Store **indices** in a decreasing monotonic stack.",
                            "When `temperatures[i] > temperatures[stack[-1]]`, pop `prev` and set `answer[prev] = i - prev`.",
                        ],
                        "sample_cases": [
                            {"input": {"temperatures": [73, 74, 75, 71, 69, 72, 76, 73]}, "output": [1, 1, 4, 2, 1, 1, 0, 0], "explanation": "Days until a strictly warmer temperature."},
                            {"input": {"temperatures": [30, 40, 50, 60]}, "output": [1, 1, 1, 0], "explanation": "Each day warms up tomorrow."},
                        ],
                        "test_cases": [
                            {"input": {"temperatures": [73, 74, 75, 71, 69, 72, 76, 73]}, "output": [1, 1, 4, 2, 1, 1, 0, 0]},
                            {"input": {"temperatures": [30, 40, 50, 60]}, "output": [1, 1, 1, 0]},
                            {"input": {"temperatures": [60, 50, 40]}, "output": [0, 0, 0]},
                            {"input": {"temperatures": [55]}, "output": [0]},
                        ],
                        "starter_code": {
                            "Python": "def solve(temperatures):\n    ans = [0] * len(temperatures)\n    stack = []  # store indices\n    for i, temp in enumerate(temperatures):\n        # TODO: pop cooler days\n        pass\n    return ans\n",
                            "C++": "#include <vector>\n#include <stack>\nusing namespace std;\n\nvector<int> solve(vector<int>& temperatures) {\n    vector<int> ans(temperatures.size(), 0);\n    stack<int> st;\n    // TODO\n    return ans;\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int[] solve(int[] temperatures) {\n        int[] ans = new int[temperatures.length];\n        Deque<Integer> st = new ArrayDeque<>();\n        // TODO\n        return ans;\n    }\n}\n",
                        },
                    },
                ],
            }
        ],
    },
    {
        "name": "Linked Lists",
        "slug": "linked-lists",
        "description": "Master pointer manipulation, dummy heads, list reversal, and Floyd's fast/slow cycle detection.",
        "order_index": 4,
        "patterns": [
            {
                "name": "Fast, Slow & Reversal",
                "slug": "linked-list-pointers",
                "description": "Represented cleanly as node-value arrays so you can practice reversal, n-th removal, and Floyd's cycle logic.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Reverse Linked List",
                        "slug": "reverse-linked-list",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given node values `values` of a singly linked list in head-to-tail order, "
                            "reverse the linked list pointer order and return the reversed values as a list.\n\n"
                            "*(Tip: build a `prev` / `curr` iterative reversal loop or in-place two-pointer swap — avoid cheating with `.reverse()`!)*"
                        ),
                        "constraints": "0 <= len(values) <= 5000",
                        "optimal_complexity": "Time: O(n) | Space: O(1) extra",
                        "hints": [
                            "Think of the classic 3-pointer dance: `nxt = curr.next; curr.next = prev; prev = curr; curr = nxt`.",
                            "When practicing with an array representation, swap `left` and `right` moving inward.",
                        ],
                        "sample_cases": [
                            {"input": {"values": [1, 2, 3, 4, 5]}, "output": [5, 4, 3, 2, 1], "explanation": "Head moves from 1 to 5."},
                            {"input": {"values": []}, "output": [], "explanation": "Empty list stays empty."},
                        ],
                        "test_cases": [
                            {"input": {"values": [1, 2, 3, 4, 5]}, "output": [5, 4, 3, 2, 1]},
                            {"input": {"values": [1, 2]}, "output": [2, 1]},
                            {"input": {"values": []}, "output": []},
                            {"input": {"values": [42]}, "output": [42]},
                        ],
                        "starter_code": {
                            "Python": "def solve(values):\n    left, right = 0, len(values) - 1\n    while left < right:\n        # TODO: reverse node order iteratively\n        pass\n    return values\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nvector<int> solve(vector<int>& values) {\n    // TODO\n    return values;\n}\n",
                            "Java": "class Solution {\n    public int[] solve(int[] values) {\n        // TODO\n        return values;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Remove Nth Node From End",
                        "slug": "remove-nth-from-end",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given node values `values` of a linked list and an integer `n`, remove the **`n`-th node from the end** "
                            "in a single pass logic and return the remaining node values."
                        ),
                        "constraints": "1 <= n <= len(values) <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(1) extra",
                        "hints": [
                            "Maintain a gap of `n` between `fast` and `slow` pointers (classic dummy-head technique).",
                            "Edge case: removing the head node when `n == len(values)`.",
                        ],
                        "sample_cases": [
                            {"input": {"values": [1, 2, 3, 4, 5], "n": 2}, "output": [1, 2, 3, 5], "explanation": "Removed node 4 (2nd from end)."},
                            {"input": {"values": [1], "n": 1}, "output": [], "explanation": "Removed the only node."},
                        ],
                        "test_cases": [
                            {"input": {"values": [1, 2, 3, 4, 5], "n": 2}, "output": [1, 2, 3, 5]},
                            {"input": {"values": [1], "n": 1}, "output": []},
                            {"input": {"values": [1, 2], "n": 2}, "output": [2]},
                            {"input": {"values": [10, 20, 30], "n": 1}, "output": [10, 20]},
                        ],
                        "starter_code": {
                            "Python": "def solve(values, n):\n    idx = len(values) - n\n    # TODO: return values without node at idx\n    return values\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nvector<int> solve(vector<int>& values, int n) {\n    // TODO\n    return values;\n}\n",
                            "Java": "class Solution {\n    public int[] solve(int[] values, int n) {\n        // TODO\n        return values;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Find Duplicate (Floyd's Cycle)",
                        "slug": "find-duplicate-number",
                        "level": 3,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an array `nums` containing `n + 1` integers where each integer is in `[1, n]`, "
                            "there is **exactly one repeated number**. Return it using **O(1)** extra space "
                            "by treating `i -> nums[i]` as a linked list with a cycle!"
                        ),
                        "constraints": "1 <= n <= 10^5\nlen(nums) == n + 1\n1 <= nums[i] <= n",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Phase 1: move `slow = nums[slow]` and `fast = nums[nums[fast]]` until they meet.",
                            "Phase 2: reset one pointer to `nums[0]` and step both by 1 until they meet at the cycle entrance.",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 3, 4, 2, 2]}, "output": 2, "explanation": "2 is repeated."},
                            {"input": {"nums": [3, 1, 3, 4, 2]}, "output": 3, "explanation": "3 is repeated."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 3, 4, 2, 2]}, "output": 2},
                            {"input": {"nums": [3, 1, 3, 4, 2]}, "output": 3},
                            {"input": {"nums": [1, 1]}, "output": 1},
                            {"input": {"nums": [2, 5, 9, 6, 9, 3, 8, 9, 7, 1]}, "output": 9},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    slow = fast = nums[0]\n    # TODO: Phase 1 detect cycle, Phase 2 find entrance\n    return slow\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    // TODO: Floyd's tortoise & hare\n    return nums[0];\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] nums) {\n        // TODO: Floyd's tortoise & hare\n        return nums[0];\n    }\n}\n",
                        },
                    },
                ],
            }
        ],
    },
    {
        "name": "Trees & Heaps",
        "slug": "trees-heaps",
        "description": "Traverse hierarchical binary trees & BSTs (DFS/BFS) and solve Top-K streaming problems using priority queues (heaps).",
        "order_index": 5,
        "patterns": [
            {
                "name": "Binary Tree & BST",
                "slug": "trees-bst",
                "description": "Trees are given as level-order arrays (`null` / `None` marks absent children).",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Maximum Depth of Binary Tree",
                        "slug": "max-depth-binary-tree",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a binary tree encoded as a **level-order array** `tree` (where `null` / `None` represents missing nodes, "
                            "and index `i`'s children are at `2*i + 1` and `2*i + 2` for complete indexing), return its **maximum depth** "
                            "(number of nodes along the longest root-to-leaf path)."
                        ),
                        "constraints": "0 <= len(tree) <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(h)",
                        "hints": [
                            "Base case: empty list or `tree[idx] is None` returns depth `0`.",
                            "Recursive relation: `1 + max(depth(2*i + 1), depth(2*i + 2))`.",
                        ],
                        "sample_cases": [
                            {"input": {"tree": [3, 9, 20, None, None, 15, 7]}, "output": 3, "explanation": "Longest path 3 -> 20 -> 15 (depth 3)."},
                            {"input": {"tree": []}, "output": 0, "explanation": "Empty tree has depth 0."},
                        ],
                        "test_cases": [
                            {"input": {"tree": [3, 9, 20, None, None, 15, 7]}, "output": 3},
                            {"input": {"tree": [1, None, 2]}, "output": 2},
                            {"input": {"tree": []}, "output": 0},
                            {"input": {"tree": [42]}, "output": 1},
                        ],
                        "starter_code": {
                            "Python": "def solve(tree):\n    def dfs(idx):\n        if idx >= len(tree) or tree[idx] is None:\n            return 0\n        # TODO: return 1 + max depth of children\n        return 1\n    return dfs(0)\n",
                            "C++": "#include <vector>\n#include <optional>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<optional<int>>& tree) {\n    // TODO\n    return 0;\n}\n",
                            "Java": "class Solution {\n    public int solve(Integer[] tree) {\n        // TODO\n        return 0;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Validate Binary Search Tree",
                        "slug": "validate-bst",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given a binary tree encoded as a level-order array `tree` (`null` / `None` for missing nodes), "
                            "return `True` if it is a **valid Binary Search Tree**.\n\n"
                            "Every node in the left subtree must be **strictly less** than its ancestor, and every right node **strictly greater**."
                        ),
                        "constraints": "1 <= len(tree) <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(h)",
                        "hints": [
                            "Checking only immediate children fails on `[5, 1, 7, None, None, 4, 9]`!",
                            "Pass `(low, high)` bounds down each recursive call.",
                        ],
                        "sample_cases": [
                            {"input": {"tree": [2, 1, 3]}, "output": True, "explanation": "1 < 2 < 3."},
                            {"input": {"tree": [5, 1, 7, None, None, 4, 9]}, "output": False, "explanation": "4 is in the right subtree of 5!"},
                        ],
                        "test_cases": [
                            {"input": {"tree": [2, 1, 3]}, "output": True},
                            {"input": {"tree": [5, 1, 4, None, None, 3, 6]}, "output": False},
                            {"input": {"tree": [5, 1, 7, None, None, 4, 9]}, "output": False},
                            {"input": {"tree": [2, 2, 2]}, "output": False},
                        ],
                        "starter_code": {
                            "Python": "def solve(tree):\n    def valid(idx, lo, hi):\n        if idx >= len(tree) or tree[idx] is None:\n            return True\n        val = tree[idx]\n        # TODO: check lo < val < hi and recurse\n        return False\n    return valid(0, float('-inf'), float('inf'))\n",
                            "C++": "#include <vector>\n#include <optional>\n#include <climits>\nusing namespace std;\n\nbool solve(vector<optional<int>>& tree) {\n    // TODO\n    return false;\n}\n",
                            "Java": "class Solution {\n    public boolean solve(Integer[] tree) {\n        // TODO\n        return false;\n    }\n}\n",
                        },
                    },
                ],
            },
            {
                "name": "Heaps & Top-K",
                "slug": "heaps-top-k",
                "description": "Use min-heaps/max-heaps (`heapq`) to extract K largest or K most frequent items in O(n log k).",
                "order_index": 2,
                "problems": [
                    {
                        "title": "Kth Largest Element in Array",
                        "slug": "kth-largest-element",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given an integer array `nums` and integer `k`, return the **`k`-th largest** element "
                            "in sorted order (not the k-th distinct element)."
                        ),
                        "constraints": "1 <= k <= len(nums) <= 10^5",
                        "optimal_complexity": "Time: O(n log k) | Space: O(k)",
                        "hints": [
                            "Maintain a min-heap of size `k` using Python's `heapq`.",
                            "When the heap size exceeds `k`, pop the smallest element; the top is the `k`-th largest.",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [3, 2, 1, 5, 6, 4], "k": 2}, "output": 5, "explanation": "Sorted desc: [6, 5, 4, 3, 2, 1] -> 5."},
                            {"input": {"nums": [3, 2, 3, 1, 2, 4, 5, 5, 6], "k": 4}, "output": 4, "explanation": "4th largest is 4."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [3, 2, 1, 5, 6, 4], "k": 2}, "output": 5},
                            {"input": {"nums": [3, 2, 3, 1, 2, 4, 5, 5, 6], "k": 4}, "output": 4},
                            {"input": {"nums": [7], "k": 1}, "output": 7},
                            {"input": {"nums": [-1, -5, -2, -3], "k": 2}, "output": -2},
                        ],
                        "starter_code": {
                            "Python": "import heapq\n\ndef solve(nums, k):\n    heap = []\n    for x in nums:\n        # TODO: push and pop if len(heap) > k\n        pass\n    return heap[0]\n",
                            "C++": "#include <vector>\n#include <queue>\nusing namespace std;\n\nint solve(vector<int>& nums, int k) {\n    priority_queue<int, vector<int>, greater<int>> pq;\n    // TODO\n    return pq.top();\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int solve(int[] nums, int k) {\n        PriorityQueue<Integer> pq = new PriorityQueue<>();\n        // TODO\n        return pq.peek();\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Top K Frequent Elements",
                        "slug": "top-k-frequent",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an integer array `nums` and integer `k`, return the `k` most frequent elements "
                            "ordered by **highest frequency first** (each test case has a unique answer order)."
                        ),
                        "constraints": "1 <= len(nums) <= 10^5\n1 <= k <= unique elements",
                        "optimal_complexity": "Time: O(n log k) | Space: O(n)",
                        "hints": [
                            "Count occurrences in a hash map first.",
                            "Push `(count, num)` into a min-heap or sort unique items by frequency descending.",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 1, 1, 2, 2, 3], "k": 2}, "output": [1, 2], "explanation": "1 appears 3x, 2 appears 2x."},
                            {"input": {"nums": [4], "k": 1}, "output": [4], "explanation": "Only one unique element."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 1, 1, 2, 2, 3], "k": 2}, "output": [1, 2]},
                            {"input": {"nums": [4], "k": 1}, "output": [4]},
                            {"input": {"nums": [5, 5, 5, 5, 2, 2, 2, 9, 9, 1], "k": 3}, "output": [5, 2, 9]},
                        ],
                        "starter_code": {
                            "Python": "from collections import Counter\n\ndef solve(nums, k):\n    counts = Counter(nums)\n    # TODO: return k elements sorted by highest frequency\n    return []\n",
                            "C++": "#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nvector<int> solve(vector<int>& nums, int k) {\n    // TODO\n    return {};\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int[] solve(int[] nums, int k) {\n        // TODO\n        return new int[]{};\n    }\n}\n",
                        },
                    },
                ],
            },
        ],
    },
    {
        "name": "Graphs & Matrices",
        "slug": "graphs-matrices",
        "description": "Traverse 2D grids and implicit graphs cleanly with BFS queues, DFS recursion, and visited tracking.",
        "order_index": 6,
        "patterns": [
            {
                "name": "Grid BFS & DFS",
                "slug": "graph-grid-traversal",
                "description": "Explore 4-directional matrix neighborhoods without infinite cycles or out-of-bounds bugs.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Flood Fill",
                        "slug": "flood-fill",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a 2D integer grid `image`, a starting cell `(sr, sc)`, and a new `color`, "
                            "replace the color of `(sr, sc)` and all 4-directionally connected cells sharing the same original color."
                        ),
                        "constraints": "1 <= rows, cols <= 50\n0 <= color <= 65535",
                        "optimal_complexity": "Time: O(m * n) | Space: O(m * n)",
                        "hints": [
                            "Guard against infinite recursion when `image[sr][sc] == color`!",
                            "Use DFS/BFS over the 4 directions `(1,0), (-1,0), (0,1), (0,-1)`.",
                        ],
                        "sample_cases": [
                            {"input": {"image": [[1, 1, 1], [1, 1, 0], [1, 0, 1]], "sr": 1, "sc": 1, "color": 2}, "output": [[2, 2, 2], [2, 2, 0], [2, 0, 1]], "explanation": "Connected 1s recolor to 2."},
                            {"input": {"image": [[0, 0, 0], [0, 0, 0]], "sr": 0, "sc": 0, "color": 0}, "output": [[0, 0, 0], [0, 0, 0]], "explanation": "Same color -> unchanged."},
                        ],
                        "test_cases": [
                            {"input": {"image": [[1, 1, 1], [1, 1, 0], [1, 0, 1]], "sr": 1, "sc": 1, "color": 2}, "output": [[2, 2, 2], [2, 2, 0], [2, 0, 1]]},
                            {"input": {"image": [[0, 0, 0], [0, 0, 0]], "sr": 0, "sc": 0, "color": 0}, "output": [[0, 0, 0], [0, 0, 0]]},
                            {"input": {"image": [[0, 0, 0], [0, 1, 1]], "sr": 1, "sc": 1, "color": 2}, "output": [[0, 0, 0], [0, 2, 2]]},
                        ],
                        "starter_code": {
                            "Python": "def solve(image, sr, sc, color):\n    orig = image[sr][sc]\n    if orig == color:\n        return image\n    # TODO: 4-directional DFS/BFS\n    return image\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nvector<vector<int>> solve(vector<vector<int>>& image, int sr, int sc, int color) {\n    // TODO\n    return image;\n}\n",
                            "Java": "class Solution {\n    public int[][] solve(int[][] image, int sr, int sc, int color) {\n        // TODO\n        return image;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Number of Islands",
                        "slug": "number-of-islands",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an `m x n` 2D grid of `1`s (land) and `0`s (water), return the total number of **islands**.\n\n"
                            "An island is formed by connecting adjacent land cells horizontally or vertically."
                        ),
                        "constraints": "1 <= m, n <= 300\ngrid[r][c] is 0 or 1",
                        "optimal_complexity": "Time: O(m * n) | Space: O(m * n)",
                        "hints": [
                            "Iterate over every cell; when you hit unvisited land (`1`), increment `count` and sink the entire island with DFS/BFS.",
                        ],
                        "sample_cases": [
                            {"input": {"grid": [[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]}, "output": 3, "explanation": "Three disconnected islands."},
                            {"input": {"grid": [[0, 0], [0, 0]]}, "output": 0, "explanation": "No land cells."},
                        ],
                        "test_cases": [
                            {"input": {"grid": [[1, 1, 0, 0], [1, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]}, "output": 3},
                            {"input": {"grid": [[0, 0], [0, 0]]}, "output": 0},
                            {"input": {"grid": [[1, 1, 1], [0, 1, 0], [1, 1, 1]]}, "output": 1},
                        ],
                        "starter_code": {
                            "Python": "def solve(grid):\n    rows, cols = len(grid), len(grid[0])\n    islands = 0\n    # TODO: DFS/BFS to sink each connected land component\n    return islands\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nint solve(vector<vector<int>>& grid) {\n    // TODO\n    return 0;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[][] grid) {\n        // TODO\n        return 0;\n    }\n}\n",
                        },
                    },
                ],
            }
        ],
    },
    {
        "name": "Bit Manipulation & Math",
        "slug": "bit-manipulation-math",
        "description": "Use XOR cancellation, shifts, and bitmasks to solve integer problems in O(1) extra space.",
        "order_index": 7,
        "patterns": [
            {
                "name": "XOR & Bitmasks",
                "slug": "bit-manipulation",
                "description": "Exploit binary identities (`a ^ a = 0`, `n & (n - 1)`) for lightning-fast constant-space solutions.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Single Number",
                        "slug": "single-number",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a non-empty array of integers `nums`, every element appears **twice** except for one. "
                            "Find that single element in **O(n)** time and **O(1)** extra space."
                        ),
                        "constraints": "1 <= len(nums) <= 3 * 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "XOR is commutative and associative: `a ^ a = 0` and `a ^ 0 = a`.",
                            "XOR every element together to cancel all duplicates.",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [2, 2, 1]}, "output": 1, "explanation": "2 ^ 2 ^ 1 = 1."},
                            {"input": {"nums": [4, 1, 2, 1, 2]}, "output": 4, "explanation": "Only 4 appears once."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [2, 2, 1]}, "output": 1},
                            {"input": {"nums": [4, 1, 2, 1, 2]}, "output": 4},
                            {"input": {"nums": [1]}, "output": 1},
                            {"input": {"nums": [-5, 3, -5]}, "output": 3},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    res = 0\n    for x in nums:\n        # TODO: XOR accumulation\n        pass\n    return res\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    int res = 0;\n    // TODO\n    return res;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] nums) {\n        int res = 0;\n        // TODO\n        return res;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Number of 1 Bits",
                        "slug": "number-of-1-bits",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a non-negative integer `n`, return the number of set bits (`1`s) in its binary representation "
                            "(Hamming weight)."
                        ),
                        "constraints": "0 <= n <= 2^31 - 1",
                        "optimal_complexity": "Time: O(set bits) | Space: O(1)",
                        "hints": [
                            "Brian Kernighan's trick: `n &= (n - 1)` clears the lowest set bit each iteration!",
                        ],
                        "sample_cases": [
                            {"input": {"n": 11}, "output": 3, "explanation": "11 in binary is 1011 (three 1s)."},
                            {"input": {"n": 128}, "output": 1, "explanation": "128 is 10000000 (one 1)."},
                        ],
                        "test_cases": [
                            {"input": {"n": 11}, "output": 3},
                            {"input": {"n": 128}, "output": 1},
                            {"input": {"n": 0}, "output": 0},
                            {"input": {"n": 255}, "output": 8},
                        ],
                        "starter_code": {
                            "Python": "def solve(n):\n    count = 0\n    while n:\n        # TODO: clear lowest set bit\n        pass\n    return count\n",
                            "C++": "int solve(int n) {\n    int count = 0;\n    while (n) {\n        // TODO\n    }\n    return count;\n}\n",
                            "Java": "class Solution {\n    public int solve(int n) {\n        int count = 0;\n        while (n != 0) {\n            // TODO\n        }\n        return count;\n    }\n}\n",
                        },
                    },
                ],
            }
        ],
    },
]
