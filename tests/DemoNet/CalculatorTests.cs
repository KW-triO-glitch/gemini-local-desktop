public class CalculatorTests
{
    [Xunit.Theory]
    [Xunit.InlineData(2, 3, 5)]
    [Xunit.InlineData(4, -1, 3)]
    public void AddsNumbers(int a, int b, int expected)
        => Xunit.Assert.Equal(expected, Calculator.Add(a, b));
}
