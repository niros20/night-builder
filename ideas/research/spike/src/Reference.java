/** Reference solutions for the 5 sample questions (ideas/research/03). */
public class Reference {
    public static int longestRise(int[] arr) {
        if (arr.length == 0) return 0;
        int best = 1, cur = 1;
        for (int i = 1; i < arr.length; i++) {
            cur = arr[i] > arr[i - 1] ? cur + 1 : 1;
            best = Math.max(best, cur);
        }
        return best;
    }
    public static boolean isPal(String s) {
        String t = s.replace(" ", "");
        for (int i = 0, j = t.length() - 1; i < j; i++, j--)
            if (t.charAt(i) != t.charAt(j)) return false;
        return true;
    }
    public static int evenDigitsSum(int n) {
        if (n == 0) return 0;
        int d = n % 10;
        return (d % 2 == 0 ? d : 0) + evenDigitsSum(n / 10);
    }
    public static Node<Integer> removeDups(Node<Integer> head) {
        Node<Integer> p = head;
        while (p != null && p.hasNext()) {
            if (p.getValue().equals(p.getNext().getValue())) p.setNext(p.getNext().getNext());
            else p = p.getNext();
        }
        return head;
    }
    public static boolean isSorted(Stack<Integer> s) {
        Stack<Integer> tmp = new Stack<>();
        boolean ok = true;
        Integer prev = null;
        while (!s.isEmpty()) {
            int x = s.pop();
            if (prev != null && x < prev) ok = false;
            prev = x;
            tmp.push(x);
        }
        while (!tmp.isEmpty()) s.push(tmp.pop());
        return ok;
    }
}
