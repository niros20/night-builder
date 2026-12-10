/** Typical WRONG student answers — the bugs the hint system must catch. */
public class WrongStudent {
    // Bug: crashes / returns 1 on empty array (forgot edge case).
    public static int longestRise(int[] arr) {
        int best = 1, cur = 1;
        for (int i = 1; i < arr.length; i++) {
            if (arr[i] >= arr[i - 1]) cur++; else cur = 1; // Bug 2: >= instead of > (not strictly rising)
            if (cur > best) best = cur;
        }
        return best;
    }
    // Bug: does not ignore spaces.
    public static boolean isPal(String s) {
        for (int i = 0; i < s.length() / 2; i++)
            if (s.charAt(i) != s.charAt(s.length() - 1 - i)) return false;
        return true;
    }
    // Bug: sums ALL digits that are at even positions instead of even digits.
    public static int evenDigitsSum(int n) {
        if (n < 10) return n % 2 == 0 ? n : 0;
        return evenDigitsSum(n / 100) + (n % 10);
    }
    // Bug: advances after removing, so triple duplicates survive.
    public static Node<Integer> removeDups(Node<Integer> head) {
        Node<Integer> p = head;
        while (p != null && p.hasNext()) {
            if (p.getValue().equals(p.getNext().getValue())) p.setNext(p.getNext().getNext());
            p = p.getNext();
        }
        return head;
    }
    // Classic bagrut trap: correct answer, but the stack is left empty.
    public static boolean isSorted(Stack<Integer> s) {
        if (s.isEmpty()) return true;
        int prev = s.pop();
        while (!s.isEmpty()) {
            int x = s.pop();
            if (x < prev) return false;
            prev = x;
        }
        return true;
    }
}
