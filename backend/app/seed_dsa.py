"""Idempotent database seed script for QuadCode.

Seeds:
1. Structured Topics -> Patterns -> Leveled Problems (Arrays: Two Pointers,
   Sliding Window, Prefix Sum; plus Dynamic Programming: 1D DP).
2. Realistic demo online peers with StudentProfile vectors so the 4th-player
   ML matchmaker works right out of the box.

Run via:
    python -m app.seed_dsa
"""

from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.dsa_seed_extra import EXTRA_ARRAY_PATTERNS, EXTRA_DP_1D_PROBLEMS, EXTRA_DP_2D_PATTERN, EXTRA_TOPICS
from app.models import Pattern, Problem, StudentProfile, Topic, User
from app.security import hash_password

SEED_DATA = [
    {
        "name": "Arrays",
        "slug": "arrays",
        "description": "Master contiguous memory patterns: opposite-end pointers, dynamic windows, and prefix accumulations.",
        "order_index": 1,
        "patterns": [
            {
                "name": "Two Pointers",
                "slug": "two-pointers",
                "description": "Eliminate nested loops on sorted or linear sequences by coordinating two indices in O(n) time and O(1) extra space.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Pair Sum in Sorted Array",
                        "slug": "pair-sum-sorted",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given a 1-indexed sorted array of integers `numbers` (non-decreasing order) "
                            "and a `target` integer, find two distinct elements whose sum equals `target`.\n\n"
                            "Return their **1-indexed** positions `[index1, index2]` with `index1 < index2`. "
                            "You may assume exactly one valid solution exists and you must use constant extra space."
                        ),
                        "constraints": "2 <= len(numbers) <= 3 * 10^4\n-1000 <= numbers[i] <= 1000\nnumbers is sorted in non-decreasing order\nExactly one valid pair exists",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Place one pointer at the start (`left = 0`) and one at the end (`right = n - 1`).",
                            "If `numbers[left] + numbers[right]` is too large, which pointer guarantees a smaller sum?",
                            "Because the array is sorted, each comparison eliminates an entire row or column of pairs.",
                        ],
                        "sample_cases": [
                            {"input": {"numbers": [2, 7, 11, 15], "target": 9}, "output": [1, 2], "explanation": "2 + 7 = 9, so indices are [1, 2] (1-indexed)."},
                            {"input": {"numbers": [2, 3, 4], "target": 6}, "output": [1, 3], "explanation": "2 + 4 = 6, so indices are [1, 3]."},
                        ],
                        "test_cases": [
                            {"input": {"numbers": [2, 7, 11, 15], "target": 9}, "output": [1, 2]},
                            {"input": {"numbers": [2, 3, 4], "target": 6}, "output": [1, 3]},
                            {"input": {"numbers": [-5, -1, 0, 3, 8], "target": 2}, "output": [2, 4]},
                            {"input": {"numbers": [-1, 0], "target": -1}, "output": [1, 2]},
                            {"input": {"numbers": [1, 2, 3, 4, 4, 9, 56], "target": 8}, "output": [4, 5]},
                        ],
                        "starter_code": {
                            "Python": "def solve(numbers, target):\n    left, right = 0, len(numbers) - 1\n    while left < right:\n        # TODO: compare current sum with target\n        pass\n    return []\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nvector<int> solve(vector<int>& numbers, int target) {\n    int left = 0, right = (int)numbers.size() - 1;\n    while (left < right) {\n        // TODO: compare current sum with target\n    }\n    return {};\n}\n",
                            "Java": "class Solution {\n    public int[] solve(int[] numbers, int target) {\n        int left = 0, right = numbers.length - 1;\n        while (left < right) {\n            // TODO: compare current sum with target\n        }\n        return new int[]{};\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Container With Most Water",
                        "slug": "container-with-most-water",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "You are given an integer array `heights` of length `n`. There are `n` vertical lines "
                            "drawn such that the two endpoints of the `i`-th line are `(i, 0)` and `(i, heights[i])`.\n\n"
                            "Find two lines that together with the x-axis form a container holding the **maximum amount of water**. "
                            "Return the maximum area."
                        ),
                        "constraints": "2 <= len(heights) <= 10^5\n0 <= heights[i] <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Area between indices `l` and `r` is `min(heights[l], heights[r]) * (r - l)`.",
                            "When you shrink the width by 1, keeping the shorter wall can never yield a larger area.",
                            "Always advance the pointer pointing to the shorter vertical line.",
                        ],
                        "sample_cases": [
                            {"input": {"heights": [1, 8, 6, 2, 5, 4, 8, 3, 7]}, "output": 49, "explanation": "Lines at index 1 (height 8) and index 8 (height 7) hold min(8,7)*(8-1) = 49."},
                            {"input": {"heights": [1, 1]}, "output": 1, "explanation": "min(1,1) * (1-0) = 1."},
                        ],
                        "test_cases": [
                            {"input": {"heights": [1, 8, 6, 2, 5, 4, 8, 3, 7]}, "output": 49},
                            {"input": {"heights": [1, 1]}, "output": 1},
                            {"input": {"heights": [4, 3, 2, 1, 4]}, "output": 16},
                            {"input": {"heights": [1, 2, 1]}, "output": 2},
                            {"input": {"heights": [0, 2, 0, 5, 0, 4]}, "output": 8},
                        ],
                        "starter_code": {
                            "Python": "def solve(heights):\n    left, right = 0, len(heights) - 1\n    best = 0\n    while left < right:\n        # TODO: compute area and move the shorter pointer\n        pass\n    return best\n",
                            "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& heights) {\n    int left = 0, right = (int)heights.size() - 1, best = 0;\n    while (left < right) {\n        // TODO: compute area and move shorter pointer\n    }\n    return best;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] heights) {\n        int left = 0, right = heights.length - 1, best = 0;\n        while (left < right) {\n            // TODO: compute area and move shorter pointer\n        }\n        return best;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Trapping Rain Water",
                        "slug": "trapping-rain-water",
                        "level": 3,
                        "difficulty": "Hard",
                        "function_name": "solve",
                        "statement": (
                            "Given `n` non-negative integers representing an elevation map where the width of each bar is `1`, "
                            "compute how much water it can trap after raining."
                        ),
                        "constraints": "1 <= len(heights) <= 2 * 10^4\n0 <= heights[i] <= 10^5",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Water trapped at index `i` is `min(max_left, max_right) - heights[i]`.",
                            "With two pointers, track `left_max` and `right_max`. If `left_max <= right_max`, the left side is the bottleneck.",
                            "Why don't we need the exact `right_max` for index `left` when `left_max <= right_max`?",
                        ],
                        "sample_cases": [
                            {"input": {"heights": [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]}, "output": 6, "explanation": "6 units of rain water are trapped between the elevation bars."},
                            {"input": {"heights": [4, 2, 0, 3, 2, 5]}, "output": 9, "explanation": "Water trapped: 0 + 2 + 4 + 1 + 2 + 0 = 9."},
                        ],
                        "test_cases": [
                            {"input": {"heights": [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1]}, "output": 6},
                            {"input": {"heights": [4, 2, 0, 3, 2, 5]}, "output": 9},
                            {"input": {"heights": [1, 2, 3, 4]}, "output": 0},
                            {"input": {"heights": [5]}, "output": 0},
                            {"input": {"heights": [3, 0, 2, 0, 4]}, "output": 7},
                        ],
                        "starter_code": {
                            "Python": "def solve(heights):\n    left, right = 0, len(heights) - 1\n    left_max = right_max = 0\n    water = 0\n    while left < right:\n        # TODO: accumulate trapped water from bottleneck side\n        pass\n    return water\n",
                            "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& heights) {\n    int left = 0, right = (int)heights.size() - 1;\n    int left_max = 0, right_max = 0, water = 0;\n    while (left < right) {\n        // TODO\n    }\n    return water;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] heights) {\n        int left = 0, right = heights.length - 1;\n        int leftMax = 0, rightMax = 0, water = 0;\n        while (left < right) {\n            // TODO\n        }\n        return water;\n    }\n}\n",
                        },
                    },
                ],
            },
            {
                "name": "Sliding Window",
                "slug": "sliding-window",
                "description": "Maintain a valid subarray window dynamically by expanding the right edge and shrinking the left when an invariant breaks.",
                "order_index": 2,
                "problems": [
                    {
                        "title": "Maximum Sum Subarray of Size K",
                        "slug": "max-sum-subarray-k",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given an array of integers `nums` and a positive integer `k`, return the "
                            "**maximum sum** of any contiguous subarray of length `k`."
                        ),
                        "constraints": "1 <= k <= len(nums) <= 10^5\n-10^4 <= nums[i] <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Compute the sum of the first `k` elements once.",
                            "When sliding right by 1, add `nums[i]` and subtract `nums[i - k]`.",
                            "Watch out for negative numbers — initialize `best` with the first window sum, not `0`!",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [2, 1, 5, 1, 3, 2], "k": 3}, "output": 9, "explanation": "Subarray [5, 1, 3] has the largest sum 9."},
                            {"input": {"nums": [2, 3, 4, 1, 5], "k": 2}, "output": 7, "explanation": "Subarray [3, 4] has sum 7."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [2, 1, 5, 1, 3, 2], "k": 3}, "output": 9},
                            {"input": {"nums": [2, 3, 4, 1, 5], "k": 2}, "output": 7},
                            {"input": {"nums": [-5, -2, -1, -8], "k": 2}, "output": -3},
                            {"input": {"nums": [10], "k": 1}, "output": 10},
                            {"input": {"nums": [1, 2, 3, 4], "k": 4}, "output": 10},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums, k):\n    window_sum = sum(nums[:k])\n    best = window_sum\n    for i in range(k, len(nums)):\n        # TODO: slide window right\n        pass\n    return best\n",
                            "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& nums, int k) {\n    int window_sum = 0;\n    for (int i = 0; i < k; ++i) window_sum += nums[i];\n    int best = window_sum;\n    // TODO: slide window\n    return best;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] nums, int k) {\n        int windowSum = 0;\n        for (int i = 0; i < k; i++) windowSum += nums[i];\n        int best = windowSum;\n        // TODO: slide window\n        return best;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Longest Substring Without Repeating Characters",
                        "slug": "longest-unique-substring",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given a string `s`, find the length of the **longest contiguous substring** "
                            "that contains no duplicate characters."
                        ),
                        "constraints": "0 <= len(s) <= 5 * 10^4\ns consists of ASCII characters",
                        "optimal_complexity": "Time: O(n) | Space: O(min(n, alphabet))",
                        "hints": [
                            "Maintain a hash map `last_seen[char] = index`.",
                            "When a duplicate appears inside the active window (`last_seen[c] >= left`), jump `left` directly to `last_seen[c] + 1`.",
                            "Never move `left` backward! Edge case: `'abba'`.",
                        ],
                        "sample_cases": [
                            {"input": {"s": "abcabcbb"}, "output": 3, "explanation": "The answer is 'abc', length 3."},
                            {"input": {"s": "abba"}, "output": 2, "explanation": "'ab' or 'ba' has length 2."},
                        ],
                        "test_cases": [
                            {"input": {"s": "abcabcbb"}, "output": 3},
                            {"input": {"s": "bbbbb"}, "output": 1},
                            {"input": {"s": "pwwkew"}, "output": 3},
                            {"input": {"s": "abba"}, "output": 2},
                            {"input": {"s": ""}, "output": 0},
                        ],
                        "starter_code": {
                            "Python": "def solve(s):\n    last_seen = {}\n    left = 0\n    best = 0\n    for right, ch in enumerate(s):\n        # TODO: shrink left if duplicate inside current window\n        pass\n    return best\n",
                            "C++": "#include <string>\n#include <unordered_map>\n#include <algorithm>\nusing namespace std;\n\nint solve(string s) {\n    unordered_map<char, int> last_seen;\n    int left = 0, best = 0;\n    // TODO\n    return best;\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int solve(String s) {\n        Map<Character, Integer> lastSeen = new HashMap<>();\n        int left = 0, best = 0;\n        // TODO\n        return best;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Minimum Size Subarray Sum",
                        "slug": "min-size-subarray-sum",
                        "level": 3,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an array of **positive** integers `nums` and a positive integer `target`, "
                            "return the minimal length of a contiguous subarray whose sum is greater than or equal to `target`. "
                            "If no such subarray exists, return `0`."
                        ),
                        "constraints": "1 <= target <= 10^9\n1 <= len(nums) <= 10^5\n1 <= nums[i] <= 10^4",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Why does the variable sliding window work here? Because every number is strictly positive!",
                            "Expand `right` until `window_sum >= target`, then shrink `left` as tightly as possible while staying `>= target`.",
                            "Challenge question: what breaks if `nums` could contain negative numbers?",
                        ],
                        "sample_cases": [
                            {"input": {"target": 7, "nums": [2, 3, 1, 2, 4, 3]}, "output": 2, "explanation": "[4, 3] has length 2 and sum 7."},
                            {"input": {"target": 11, "nums": [1, 1, 1, 1, 1]}, "output": 0, "explanation": "No subarray reaches 11."},
                        ],
                        "test_cases": [
                            {"input": {"target": 7, "nums": [2, 3, 1, 2, 4, 3]}, "output": 2},
                            {"input": {"target": 4, "nums": [1, 4, 4]}, "output": 1},
                            {"input": {"target": 11, "nums": [1, 1, 1, 1, 1]}, "output": 0},
                            {"input": {"target": 15, "nums": [5, 1, 3, 5, 10, 7, 4, 9, 2, 8]}, "output": 2},
                        ],
                        "starter_code": {
                            "Python": "def solve(target, nums):\n    left = 0\n    window_sum = 0\n    best = float('inf')\n    for right, val in enumerate(nums):\n        window_sum += val\n        while window_sum >= target:\n            # TODO: update best and shrink left\n            pass\n    return 0 if best == float('inf') else best\n",
                            "C++": "#include <vector>\n#include <climits>\n#include <algorithm>\nusing namespace std;\n\nint solve(int target, vector<int>& nums) {\n    int left = 0, sum = 0, best = INT_MAX;\n    // TODO\n    return best == INT_MAX ? 0 : best;\n}\n",
                            "Java": "class Solution {\n    public int solve(int target, int[] nums) {\n        int left = 0, sum = 0, best = Integer.MAX_VALUE;\n        // TODO\n        return best == Integer.MAX_VALUE ? 0 : best;\n    }\n}\n",
                        },
                    },
                ],
            },
            {
                "name": "Prefix Sum",
                "slug": "prefix-sum",
                "description": "Precompute cumulative totals to answer subarray sum queries and count target subarrays in O(1) per step — even with negative numbers.",
                "order_index": 3,
                "problems": [
                    {
                        "title": "Find Pivot Index",
                        "slug": "find-pivot-index",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "Given an integer array `nums`, return the **leftmost pivot index** where the sum of all "
                            "elements strictly to the left equals the sum of all elements strictly to the right. "
                            "Return `-1` if no such index exists."
                        ),
                        "constraints": "1 <= len(nums) <= 10^4\n-1000 <= nums[i] <= 1000",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "Compute `total = sum(nums)` once.",
                            "At index `i`, `right_sum = total - left_sum - nums[i]`.",
                            "Check the boundary case where index `0` is the pivot (left sum is 0).",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 7, 3, 6, 5, 6]}, "output": 3, "explanation": "Left sum (1+7+3=11) == Right sum (5+6=11)."},
                            {"input": {"nums": [2, 1, -1]}, "output": 0, "explanation": "Left sum (0) == Right sum (1 + -1 = 0)."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 7, 3, 6, 5, 6]}, "output": 3},
                            {"input": {"nums": [1, 2, 3]}, "output": -1},
                            {"input": {"nums": [2, 1, -1]}, "output": 0},
                            {"input": {"nums": [-1, -1, 0, 1, 1, 0]}, "output": 5},
                            {"input": {"nums": [0]}, "output": 0},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    total = sum(nums)\n    left_sum = 0\n    for i, val in enumerate(nums):\n        # TODO: check if left_sum == right_sum\n        left_sum += val\n    return -1\n",
                            "C++": "#include <vector>\n#include <numeric>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    int total = accumulate(nums.begin(), nums.end(), 0);\n    int left_sum = 0;\n    // TODO\n    return -1;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] nums) {\n        int total = 0;\n        for (int v : nums) total += v;\n        int leftSum = 0;\n        // TODO\n        return -1;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Subarray Sum Equals K",
                        "slug": "subarray-sum-equals-k",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an array of integers `nums` (which may include **zeros and negative numbers**) "
                            "and an integer `k`, return the total number of contiguous subarrays whose sum equals `k`."
                        ),
                        "constraints": "1 <= len(nums) <= 2 * 10^4\n-1000 <= nums[i] <= 1000\n-10^7 <= k <= 10^7",
                        "optimal_complexity": "Time: O(n) | Space: O(n)",
                        "hints": [
                            "If `prefix[j] - prefix[i] == k`, then `prefix[i] == prefix[j] - k`.",
                            "Store counts of seen prefix sums in a dictionary initialized with `{0: 1}`.",
                            "Why must we look up `prefix - k` BEFORE incrementing `counts[prefix]`? Test `k = 0`!",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 1, 1], "k": 2}, "output": 2, "explanation": "[1, 1] at (0..1) and (1..2)."},
                            {"input": {"nums": [1, 2, 3], "k": 3}, "output": 2, "explanation": "[1, 2] and [3]."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 1, 1], "k": 2}, "output": 2},
                            {"input": {"nums": [1, 2, 3], "k": 3}, "output": 2},
                            {"input": {"nums": [1, -1, 0], "k": 0}, "output": 3},
                            {"input": {"nums": [0, 0, 0], "k": 0}, "output": 6},
                            {"input": {"nums": [3, 4, 7, 2, -3, 1, 4, 2], "k": 7}, "output": 4},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums, k):\n    counts = {0: 1}\n    prefix = 0\n    ans = 0\n    for val in nums:\n        prefix += val\n        # TODO: accumulate counts of (prefix - k) and record prefix\n    return ans\n",
                            "C++": "#include <vector>\n#include <unordered_map>\nusing namespace std;\n\nint solve(vector<int>& nums, int k) {\n    unordered_map<int, int> counts;\n    counts[0] = 1;\n    int prefix = 0, ans = 0;\n    // TODO\n    return ans;\n}\n",
                            "Java": "import java.util.*;\n\nclass Solution {\n    public int solve(int[] nums, int k) {\n        Map<Integer, Integer> counts = new HashMap<>();\n        counts.put(0, 1);\n        int prefix = 0, ans = 0;\n        // TODO\n        return ans;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "Product of Array Except Self",
                        "slug": "product-except-self",
                        "level": 3,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an integer array `nums`, return an array `answer` such that `answer[i]` equals "
                            "the product of all elements of `nums` except `nums[i]`.\n\n"
                            "You must solve it in **O(n)** time and **without using division**."
                        ),
                        "constraints": "2 <= len(nums) <= 10^5\n-30 <= nums[i] <= 30",
                        "optimal_complexity": "Time: O(n) | Space: O(1) extra (excluding output)",
                        "hints": [
                            "Every result index is simply `(prefix product before i) * (suffix product after i)`.",
                            "First pass left-to-right fills `answer[i]` with prefix products.",
                            "Second pass right-to-left multiplies by a running `suffix` scalar.",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 2, 3, 4]}, "output": [24, 12, 8, 6], "explanation": "Prefix * suffix without division."},
                            {"input": {"nums": [-1, 1, 0, -3, 3]}, "output": [0, 0, 9, 0, 0], "explanation": "Handles zero cleanly without division by zero."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 2, 3, 4]}, "output": [24, 12, 8, 6]},
                            {"input": {"nums": [-1, 1, 0, -3, 3]}, "output": [0, 0, 9, 0, 0]},
                            {"input": {"nums": [0, 0]}, "output": [0, 0]},
                            {"input": {"nums": [2, 3]}, "output": [3, 2]},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    n = len(nums)\n    answer = [1] * n\n    # TODO: prefix pass then suffix pass\n    return answer\n",
                            "C++": "#include <vector>\nusing namespace std;\n\nvector<int> solve(vector<int>& nums) {\n    int n = nums.size();\n    vector<int> answer(n, 1);\n    // TODO\n    return answer;\n}\n",
                            "Java": "import java.util.Arrays;\n\nclass Solution {\n    public int[] solve(int[] nums) {\n        int n = nums.length;\n        int[] answer = new int[n];\n        Arrays.fill(answer, 1);\n        // TODO\n        return answer;\n    }\n}\n",
                        },
                    },
                ],
            },
        ],
    },
    {
        "name": "Dynamic Programming",
        "slug": "dynamic-programming",
        "description": "Turn exponential recursion into linear/polynomial state transitions by caching overlapping subproblems.",
        "order_index": 8,
        "patterns": [
            {
                "name": "1D State Transitions",
                "slug": "1d-state-dp",
                "description": "Build optimal answers step-by-step where each state depends on a bounded lookback window.",
                "order_index": 1,
                "problems": [
                    {
                        "title": "Climbing Stairs",
                        "slug": "climbing-stairs",
                        "level": 1,
                        "difficulty": "Easy",
                        "function_name": "solve",
                        "statement": (
                            "You are climbing a staircase with `n` steps. Each time you can climb either `1` or `2` steps. "
                            "In how many distinct ways can you reach the top?"
                        ),
                        "constraints": "1 <= n <= 45",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "To land on step `i`, your last move came from `i - 1` or `i - 2`.",
                            "That gives the recurrence `ways[i] = ways[i - 1] + ways[i - 2]`.",
                            "Only the previous two values are needed at any time.",
                        ],
                        "sample_cases": [
                            {"input": {"n": 2}, "output": 2, "explanation": "1+1 or 2."},
                            {"input": {"n": 3}, "output": 3, "explanation": "1+1+1, 1+2, or 2+1."},
                        ],
                        "test_cases": [
                            {"input": {"n": 1}, "output": 1},
                            {"input": {"n": 2}, "output": 2},
                            {"input": {"n": 3}, "output": 3},
                            {"input": {"n": 5}, "output": 8},
                            {"input": {"n": 10}, "output": 89},
                        ],
                        "starter_code": {
                            "Python": "def solve(n):\n    if n <= 2:\n        return n\n    prev2, prev1 = 1, 2\n    # TODO: iterate from step 3 to n\n    return prev1\n",
                            "C++": "int solve(int n) {\n    if (n <= 2) return n;\n    int prev2 = 1, prev1 = 2;\n    // TODO\n    return prev1;\n}\n",
                            "Java": "class Solution {\n    public int solve(int n) {\n        if (n <= 2) return n;\n        int prev2 = 1, prev1 = 2;\n        // TODO\n        return prev1;\n    }\n}\n",
                        },
                    },
                    {
                        "title": "House Robber",
                        "slug": "house-robber",
                        "level": 2,
                        "difficulty": "Medium",
                        "function_name": "solve",
                        "statement": (
                            "Given an integer array `nums` representing money in each house along a street, "
                            "return the maximum amount you can collect without taking from two **adjacent** houses."
                        ),
                        "constraints": "1 <= len(nums) <= 100\n0 <= nums[i] <= 400",
                        "optimal_complexity": "Time: O(n) | Space: O(1)",
                        "hints": [
                            "At house `i`, decide: skip it (`best_prev`) or take it (`nums[i] + best_prev2`).",
                            "Why does greedy (taking odd vs even indices) fail on `[2, 1, 1, 2]`?",
                        ],
                        "sample_cases": [
                            {"input": {"nums": [1, 2, 3, 1]}, "output": 4, "explanation": "Take house 0 (1) and house 2 (3) = 4."},
                            {"input": {"nums": [2, 1, 1, 2]}, "output": 4, "explanation": "Take house 0 (2) and house 3 (2) = 4."},
                        ],
                        "test_cases": [
                            {"input": {"nums": [1, 2, 3, 1]}, "output": 4},
                            {"input": {"nums": [2, 7, 9, 3, 1]}, "output": 12},
                            {"input": {"nums": [2, 1, 1, 2]}, "output": 4},
                            {"input": {"nums": [5]}, "output": 5},
                        ],
                        "starter_code": {
                            "Python": "def solve(nums):\n    prev2 = prev1 = 0\n    for amount in nums:\n        # TODO: decide skip vs rob\n        pass\n    return prev1\n",
                            "C++": "#include <vector>\n#include <algorithm>\nusing namespace std;\n\nint solve(vector<int>& nums) {\n    int prev2 = 0, prev1 = 0;\n    // TODO\n    return prev1;\n}\n",
                            "Java": "class Solution {\n    public int solve(int[] nums) {\n        int prev2 = 0, prev1 = 0;\n        // TODO\n        return prev1;\n    }\n}\n",
                        },
                    },
                ],
            }
        ],
    },
]

# Merge extended Array patterns, extra DP problems, and all core data-type topics
SEED_DATA[0]["patterns"].extend(EXTRA_ARRAY_PATTERNS)
SEED_DATA[1]["patterns"][0]["problems"].extend(EXTRA_DP_1D_PROBLEMS)
SEED_DATA[1]["patterns"].append(EXTRA_DP_2D_PATTERN)
SEED_DATA.extend(EXTRA_TOPICS)

DEMO_PEERS = [
    ("Aarav Mehta", "aarav_py", "aarav@demo.quadcode.dev", "Python", "Intermediate", 7, 0.82, 0.78, 0.65, 0.45),
    ("Maya Lin", "maya_cpp", "maya@demo.quadcode.dev", "C++", "Advanced", 14, 0.92, 0.88, 0.84, 0.76),
    ("Rohan Verma", "rohan_java", "rohan@demo.quadcode.dev", "Java", "Intermediate", 5, 0.71, 0.68, 0.60, 0.42),
    ("Sofia Reyes", "sofia_py", "sofia@demo.quadcode.dev", "Python", "Beginner", 3, 0.45, 0.40, 0.30, 0.18),
    ("Kabir Nair", "kabir_py", "kabir@demo.quadcode.dev", "Python", "Advanced", 21, 0.90, 0.85, 0.88, 0.80),
    ("Liam Chen", "liam_cpp", "liam@demo.quadcode.dev", "C++", "Beginner", 2, 0.48, 0.35, 0.38, 0.25),
    ("Diya Kapoor", "diya_java", "diya@demo.quadcode.dev", "Java", "Advanced", 11, 0.86, 0.79, 0.77, 0.70),
]


def seed_database(db: Session) -> dict[str, int]:
    """Upsert topics, patterns, problems, and demo matchmaking peers idempotently."""
    created_topics = 0
    created_patterns = 0
    created_problems = 0
    created_peers = 0

    for t_data in SEED_DATA:
        topic = db.query(Topic).filter(Topic.slug == t_data["slug"]).first()
        if not topic:
            topic = Topic(
                name=t_data["name"],
                slug=t_data["slug"],
                description=t_data["description"],
                order_index=t_data["order_index"],
            )
            db.add(topic)
            db.flush()
            created_topics += 1
        else:
            topic.name = t_data["name"]
            topic.description = t_data["description"]
            topic.order_index = t_data["order_index"]

        for p_data in t_data["patterns"]:
            pattern = db.query(Pattern).filter(Pattern.slug == p_data["slug"]).first()
            if not pattern:
                pattern = Pattern(
                    topic_id=topic.id,
                    name=p_data["name"],
                    slug=p_data["slug"],
                    description=p_data["description"],
                    order_index=p_data["order_index"],
                )
                db.add(pattern)
                db.flush()
                created_patterns += 1
            else:
                pattern.topic_id = topic.id
                pattern.name = p_data["name"]
                pattern.description = p_data["description"]
                pattern.order_index = p_data["order_index"]

            for prob_data in p_data["problems"]:
                normalized_prob = dict(prob_data)
                normalized_prob["sample_cases"] = [
                    {
                        **c,
                        "expected": c.get("expected", c.get("output")),
                        "output": c.get("output", c.get("expected")),
                    }
                    for c in prob_data.get("sample_cases", [])
                ]
                normalized_prob["test_cases"] = [
                    {
                        **c,
                        "expected": c.get("expected", c.get("output")),
                        "output": c.get("output", c.get("expected")),
                    }
                    for c in prob_data.get("test_cases", [])
                ]

                problem = db.query(Problem).filter(Problem.slug == normalized_prob["slug"]).first()
                if not problem:
                    problem = Problem(pattern_id=pattern.id, **normalized_prob)
                    db.add(problem)
                    created_problems += 1
                else:
                    problem.pattern_id = pattern.id
                    for key, value in normalized_prob.items():
                        setattr(problem, key, value)

    # Seed realistic online solo peers for matchmaking demos (hashed random password)
    for name, username, email, lang, level, streak, arr, tp, sw, dp in DEMO_PEERS:
        user = db.query(User).filter(User.username == username).first()
        if not user:
            user = User(
                name=name,
                username=username,
                email=email,
                password_hash=hash_password("demo-peer-not-for-login"),
                preferred_language=lang,
                skill_level=level,
                streak_count=streak,
                is_online=True,
                is_demo_peer=True,
            )
            db.add(user)
            db.flush()
            created_peers += 1
        profile = db.query(StudentProfile).filter(StudentProfile.user_id == user.id).first()
        if not profile:
            profile = StudentProfile(
                user_id=user.id,
                arrays_score=arr,
                two_pointers_score=tp,
                sliding_window_score=sw,
                dp_score=dp,
            )
            db.add(profile)

    db.commit()
    return {
        "created_topics": created_topics,
        "created_patterns": created_patterns,
        "created_problems": created_problems,
        "created_peers": created_peers,
        "total_topics": db.query(Topic).count(),
        "total_patterns": db.query(Pattern).count(),
        "total_problems": db.query(Problem).count(),
    }


def main() -> None:
    init_db()
    with SessionLocal() as db:
        summary = seed_database(db)
    print(f"QuadCode seed complete: {summary}")


if __name__ == "__main__":
    main()
