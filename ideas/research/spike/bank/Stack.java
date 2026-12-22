import java.util.ArrayList;
/** Simplified version of the bagrut Stack<T> class: push, pop, top, isEmpty. */
public class Stack<T> {
    private final ArrayList<T> items = new ArrayList<>();
    public void push(T x) { items.add(x); }
    public T pop() { return items.remove(items.size() - 1); }
    public T top() { return items.get(items.size() - 1); }
    public boolean isEmpty() { return items.isEmpty(); }
    /** Bottom-to-top string, used only by the tests. */
    public String dump() { return items.toString(); }
}
