import java.util.LinkedList;
/** Simplified bagrut Queue<T>: insert (to the back), remove (from the front), head, isEmpty. */
public class Queue<T> {
    private final LinkedList<T> items = new LinkedList<>();
    public void insert(T x) { items.addLast(x); }
    public T remove() { return items.removeFirst(); }
    public T head() { return items.getFirst(); }
    public boolean isEmpty() { return items.isEmpty(); }
    /** Front-to-back string, used only by the tests. */
    public String dump() { return items.toString(); }
}
